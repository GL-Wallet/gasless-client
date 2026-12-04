/**
 * Face ID self-heal: after a stale token, the right passcode saves the token
 * again. The stale token may be an older passcode that still opens a locked
 * wallet: that wallet is re-encrypted first, and if that cannot be written
 * the stale token is kept (never the only copy lost).
 */
import type { Rekey, Wallet } from '@/entities/wallet'
import CryptoJS from 'crypto-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/entities/wallet', async () => ({
  ...(await import('@/entities/wallet/model/vault')),
  ...(await import('@/entities/wallet/model/types')),
  useWalletStore: { getState: () => ({ addresses: [], rekeyWallets: vi.fn() }) },
  readWalletArchive: async () => [],
}))
vi.mock('@/shared/hooks/useBiometry', () => ({ updateBiometryToken: vi.fn() }))

const { healBiometryToken } = await import('../model/healBiometry')
const { tryDecrypt } = await import('@/entities/wallet/model/vault')

const CURRENT = '111111'
const OLD = '222222'
const PHRASE = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const ADDRESS = 'TUJ2YbSDGtCqzRz7quPQidRCMC98jDAPXc'

function wallet(passcode: string): Wallet {
  return { kind: 'mnemonic', name: 'W', address: ADDRESS, encryptedMnemonic: CryptoJS.AES.encrypt(PHRASE, passcode).toString() } as Wallet
}

function deps(wallets: Wallet[], over: Partial<{ rekey: (u: Rekey[]) => Promise<void>, saveToken: (t: string) => Promise<boolean | null> }> = {}) {
  const saved: string[] = []
  const rekeyed: Rekey[][] = []
  return {
    saved,
    rekeyed,
    deps: {
      wallets: () => wallets,
      readArchive: async () => [],
      rekey: over.rekey ?? (async (u: Rekey[]) => {
        rekeyed.push(u)
      }),
      saveToken: over.saveToken ?? (async (t: string) => {
        saved.push(t)
        return true
      }),
    },
  }
}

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

  it('the token cannot be saved: reports false', async () => {
    const d = deps([wallet(CURRENT)], { saveToken: async () => null })
    await expect(healBiometryToken(null, CURRENT, d.deps)).resolves.toBe(false)
  })
})
