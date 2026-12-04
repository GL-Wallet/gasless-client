/**
 * Face ID self-heal: after a stale token, the right passcode saves the token
 * again. The stale token may be an older passcode that still opens a locked
 * wallet: that wallet is re-encrypted first, and if that cannot be written
 * the stale token is kept (never the only copy lost).
 */
import type { Rekey, Wallet } from '@/entities/wallet'
import CryptoJS from 'crypto-js'
import { md5 } from 'js-md5'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/entities/wallet', async () => ({
  ...(await import('@/entities/wallet/model/vault')),
  ...(await import('@/entities/wallet/model/types')),
  useWalletStore: { getState: () => ({ addresses: [], rekeyWallets: vi.fn() }) },
  readWalletArchive: async () => [],
  readStoredOnlyWallets: async () => [],
  listArchivedAddresses: async () => [],
}))
vi.mock('@/kernel/auth', async () => ({ ...(await import('@/kernel/auth/utils/getHashedPasscode')) }))
vi.mock('@/kernel/auth/utils/readStoredPasscode', () => ({ readPasscodeHashStrict: vi.fn() }))
vi.mock('@/shared/hooks/useBiometry', () => ({ updateBiometryToken: vi.fn(), authenticateBiometry: vi.fn(), biometryTokenSaved: vi.fn() }))

const { healBiometryToken } = await import('../model/healBiometry')
const { tryDecrypt } = await import('@/entities/wallet/model/vault')

const CURRENT = '111111'
const OLD = '222222'
const PHRASE = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const ADDRESS = 'TUJ2YbSDGtCqzRz7quPQidRCMC98jDAPXc'

function wallet(passcode: string): Wallet {
  return { kind: 'mnemonic', name: 'W', address: ADDRESS, encryptedMnemonic: CryptoJS.AES.encrypt(PHRASE, passcode).toString() } as Wallet
}

interface Over {
  rekey?: (u: Rekey[]) => Promise<void>
  saveToken?: (t: string | null) => Promise<boolean | null>
  storedOnly?: Wallet[]
  archive?: Record<string, string[]>
  hash?: string | null
  archiveFails?: boolean
}

function deps(wallets: Wallet[], over: Over = {}) {
  const saved: Array<string | null> = []
  const rekeyed: Rekey[][] = []
  return {
    saved,
    rekeyed,
    deps: {
      wallets: () => wallets,
      storedOnly: async () => over.storedOnly ?? [],
      archivedAddresses: async () => Object.keys(over.archive ?? {}),
      readArchive: async (a: string) => {
        if (over.archiveFails)
          throw new Error('CloudStorage read failed')
        return over.archive?.[a] ?? []
      },
      storedHash: async () => (over.hash === undefined ? md5(CURRENT) : over.hash),
      rekey: over.rekey ?? (async (u: Rekey[]) => {
        rekeyed.push(u)
      }),
      writeToken: over.saveToken ?? (async (t: string | null) => {
        saved.push(t)
        return true
      }),
    },
  }
}

const enc = (passcode: string) => CryptoJS.AES.encrypt(PHRASE, passcode).toString()

describe('healBiometryToken', () => {
  it('no token on the device: saves the current passcode', async () => {
    const d = deps([wallet(CURRENT)])
    await expect(healBiometryToken(null, CURRENT, d.deps)).resolves.toBe(true)
    expect(d.saved).toEqual([CURRENT])
    expect(d.rekeyed).toEqual([])
  })

  it('stale token = an older passcode that opens a locked wallet: re-encrypts it, THEN saves the token', async () => {
    const order: string[] = []
    const d = deps([wallet(OLD)], {
      rekey: async (u) => {
        order.push('rekey')
        expect(u).toHaveLength(1)
        expect(u[0].address).toBe(ADDRESS)
        expect(tryDecrypt(u[0].encryptedMnemonic, CURRENT)).toBe(PHRASE)
      },
      saveToken: async () => {
        order.push('token')
        return true
      },
    })
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(true)
    expect(order).toEqual(['rekey', 'token'])
  })

  it('the rescue cannot be written: the stale token is kept (not overwritten)', async () => {
    const d = deps([wallet(OLD)], { rekey: async () => {
      throw new Error('CloudStorage refused')
    } })
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(false)
    expect(d.saved).toEqual([])
  })

  it('stale token opens nothing: no rewrite, the token is saved', async () => {
    const d = deps([wallet(CURRENT)])
    await expect(healBiometryToken('999999', CURRENT, d.deps)).resolves.toBe(true)
    expect(d.rekeyed).toEqual([])
    expect(d.saved).toEqual([CURRENT])
  })

  it('the archive cannot be read: the stale token is kept', async () => {
    const d = deps([wallet(OLD)], { archiveFails: true })
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(false)
    expect(d.saved).toEqual([])
  })

  it('the stale token opens a wallet only another device stored: kept (cannot be rescued here)', async () => {
    const d = deps([], { storedOnly: [wallet(OLD)] })
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(false)
    expect(d.saved).toEqual([])
  })

  it('the stale token opens an archive-only wallet (signed out) the current passcode does not: kept', async () => {
    const d = deps([], { archive: { [ADDRESS]: [enc(OLD)] } })
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(false)
    expect(d.saved).toEqual([])
  })

  it('old copies in the archive of a wallet the current passcode opens: no dependency, token saved', async () => {
    const d = deps([wallet(CURRENT)], { archive: { [ADDRESS]: [enc(OLD)] } })
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(true)
    expect(d.rekeyed).toEqual([])
    expect(d.saved).toEqual([CURRENT])
  })

  it('a phrase for another address under the stale token: kept', async () => {
    const other = { ...wallet(OLD), address: 'TXYZ' } as Wallet
    const d = deps([other])
    await expect(healBiometryToken(OLD, CURRENT, d.deps)).resolves.toBe(false)
    expect(d.saved).toEqual([])
  })

  it('the passcode is no longer the stored one (changed on another device): nothing written', async () => {
    const d = deps([wallet(CURRENT)], { hash: md5('333333') })
    await expect(healBiometryToken(null, CURRENT, d.deps)).resolves.toBe(false)
    expect(d.saved).toEqual([])
  })

  it('switch off (next = null): removes the token only after the same checks', async () => {
    const d = deps([wallet(CURRENT)])
    await expect(healBiometryToken(CURRENT, CURRENT, d.deps, null)).resolves.toBe(true)
    expect(d.saved).toEqual([null])
    const k = deps([wallet(OLD)], { rekey: async () => {
      throw new Error('x')
    } })
    await expect(healBiometryToken(OLD, CURRENT, k.deps, null)).resolves.toBe(false)
    expect(k.saved).toEqual([])
  })

  it('the token cannot be saved: reports false', async () => {
    const d = deps([wallet(CURRENT)], { saveToken: async () => null })
    await expect(healBiometryToken(null, CURRENT, d.deps)).resolves.toBe(false)
  })
})
