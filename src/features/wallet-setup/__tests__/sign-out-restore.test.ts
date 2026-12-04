/**
 * ONE app passcode (owner bug: "it requires a NEW passcode each time I create
 * or import a wallet"). Money-critical: no flow may leave a wallet encrypted
 * with a passcode the stored hash does not match, nor drop an encrypted blob.
 */
import { md5 } from 'js-md5'
import { TronWeb } from 'tronweb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = vi.hoisted(() => {
  const data = new Map<string, string>()
  const state = { failWrites: new Set<string>(), failReads: new Set<string>(), writes: [] as string[], beforeWrite: null as null | ((key: string) => void) }
  const backend = {
    async getItem(key: string) {
      if (state.failReads.has(key))
        throw new Error('CloudStorage read failed')
      return data.get(key) ?? ''
    },
    async getKeys() {
      return [...data.keys()]
    },
    async setItem(key: string, value: string) {
      state.beforeWrite?.(key)
      if (state.failWrites.has(key))
        throw new Error('CloudStorage refused')
      state.writes.push(key)
      data.set(key, value)
    },
  }
  return {
    data,
    state,
    service: {
      isTelegram: true,
      backend,
      async read(key: string) {
        const raw = data.get(key)
        return { value: raw ? JSON.parse(raw) : null }
      },
      async set(key: string, value: unknown) {
        await backend.setItem(key, JSON.stringify(value)).catch(() => {})
      },
    },
  }
})
vi.mock('@/kernel/cloud-storage', () => ({ cloudStorageService: storage.service }))
vi.mock('@/kernel/signer', () => ({ disconnectWallet: vi.fn(), isExternalKind: (k: string) => k !== 'mnemonic' }))
vi.mock('@/kernel/web-auth', () => ({ clearWebSession: vi.fn(), getWebSession: () => null }))
vi.mock('@/kernel/tron', () => ({
  tronService: {
    createWallet: () => TronWeb.createRandom(),
    restoreWallet: (m: string) => TronWeb.fromMnemonic(m),
  },
  decryptAndGetWallet: vi.fn(),
}))
vi.mock('@/shared/lib/i18n', () => ({ default: { t: (_k: string, d: string) => d } }))
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }))
vi.mock('wouter/use-browser-location', () => ({ navigate: vi.fn() }))
// The kernel's auth model only (its UI needs a browser).
vi.mock('@/kernel/auth', async () => ({
  ...(await import('@/kernel/auth/model/store')),
  ...(await import('@/kernel/auth/model/policy')),
  ...(await import('@/kernel/auth/utils/getHashedPasscode')),
  ...(await import('@/kernel/auth/utils/savePasscodeHash')),
}))

const { useWalletStore } = await import('@/entities/wallet/model/store')
const { tryDecrypt } = await import('@/entities/wallet/model/vault')
const { backupState } = await import('../ui/SignOutSheet')
const { useAuthStore } = await import('@/kernel/auth/model/store')
const { encrypt } = await import('@/shared/lib/crypto-js')
const { restoreArchivedWallet } = await import('../model/restoreArchived')
const { archiveAllWalletBlobs, listArchivedAddresses } = await import('@/entities/wallet/model/store')

const WALLETS = 'wallet-storage'
const HASH = 'passcode-storage'
const P1 = '111111'
const P2 = '222222'
const PHRASE_A = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const addressOf = (phrase: string) => TronWeb.fromMnemonic(phrase).address
const balances = { TRX: 0, USDT: 0 }
const storedWallets = () => (JSON.parse(storage.data.get(WALLETS) ?? '{"addresses":[]}').addresses as Array<{ address: string, encryptedMnemonic: string }>)
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

/** A signed-in wallet A under P1, then what sign-out leaves: archives only, no hash, no list. */
async function signedOut() {
  storage.data.set(WALLETS, JSON.stringify({ activeIndex: 0, addresses: [{ name: 'A', address: addressOf(PHRASE_A), balances, encryptedMnemonic: encrypt(PHRASE_A, P1) }] }))
  storage.data.set(HASH, JSON.stringify(md5(P1)))
  await useWalletStore.getState().loadWallets()
  await archiveAllWalletBlobs()
  useWalletStore.getState().resetStore()
  await flush()
  storage.data.delete(WALLETS)
  storage.data.delete(HASH)
  useAuthStore.getState().set({ passcode: null, hashedPasscode: null, isAuthenticated: false, passcodeRead: 'none', requiresSetup: true })
}

beforeEach(() => {
  storage.data.clear()
  storage.state.failWrites.clear()
  storage.state.failReads.clear()
  storage.state.writes = []
  useWalletStore.getState().resetStore()
  useAuthStore.getState().resetStore()
})

describe('sign out from More', () => {
  it('backup status: confirmed or imported is backed up; unknown or pending is not; connected has no phrase', () => {
    const w = { address: 'T1', balances, kind: 'mnemonic', encryptedMnemonic: 'x' } as const
    expect(backupState(w, { origin: 'created', backup: 'done' })).toBe('backed-up')
    expect(backupState(w, { origin: 'imported' })).toBe('backed-up')
    expect(backupState(w, { origin: 'created', backup: 'pending' })).toBe('not-backed-up')
    expect(backupState(w, undefined)).toBe('not-backed-up')
    expect(backupState({ address: 'T2', balances, kind: 'tronlink' }, undefined)).toBe('connected')
  })

  it('sign-out keeps an archive of every phrase', async () => {
    await signedOut()
    expect(await listArchivedAddresses()).toEqual([addressOf(PHRASE_A)])
  })
})

describe('restore a previous wallet (archive)', () => {
  it('the old passcode opens it, becomes the app passcode, and the wallet is back', async () => {
    await signedOut()
    expect(await restoreArchivedWallet(addressOf(PHRASE_A), P1)).toBe('added')
    await flush()
    expect(JSON.parse(storage.data.get(HASH)!)).toBe(md5(P1))
    expect(storedWallets().map(w => w.address)).toEqual([addressOf(PHRASE_A)])
    expect(tryDecrypt(storedWallets()[0].encryptedMnemonic, P1)).toBe(PHRASE_A)
    // The archive is untouched.
    expect(await listArchivedAddresses()).toEqual([addressOf(PHRASE_A)])
  })

  it('a wrong passcode writes nothing', async () => {
    await signedOut()
    storage.state.writes = []
    await expect(restoreArchivedWallet(addressOf(PHRASE_A), P2)).rejects.toMatchObject({ code: 'WRONG_PASSCODE' })
    expect(storage.state.writes).toEqual([])
    expect(storage.data.has(HASH)).toBe(false)
  })

  it('never replaces a hash another session stored meanwhile', async () => {
    await signedOut()
    storage.data.set(HASH, JSON.stringify(md5(P2)))
    await expect(restoreArchivedWallet(addressOf(PHRASE_A), P1)).rejects.toMatchObject({ code: 'NO_HASH' })
    expect(JSON.parse(storage.data.get(HASH)!)).toBe(md5(P2))
    expect(storage.data.has(WALLETS)).toBe(false)
  })

  it('with an app passcode already set (unlocked), it is re-encrypted with that one', async () => {
    await signedOut()
    storage.data.set(HASH, JSON.stringify(md5(P2)))
    useAuthStore.getState().set({ passcode: P2, hashedPasscode: md5(P2), passcodeRead: 'found', isAuthenticated: true })
    expect(await restoreArchivedWallet(addressOf(PHRASE_A), P1)).toBe('added')
    await flush()
    expect(tryDecrypt(storedWallets()[0].encryptedMnemonic, P2)).toBe(PHRASE_A)
  })
})
