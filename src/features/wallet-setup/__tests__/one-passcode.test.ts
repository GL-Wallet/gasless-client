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
  const state = { failWrites: new Set<string>(), writes: [] as string[] }
  const backend = {
    async getItem(key: string) {
      return data.get(key) ?? ''
    },
    async setItem(key: string, value: string) {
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
const { lockedWalletAddresses, planUnlockWithOldPasscode, tryDecrypt, VaultError } = await import('@/entities/wallet/model/vault')
const { useAuthStore } = await import('@/kernel/auth/model/store')
const { passcodeAction, successWritesHash } = await import('@/kernel/auth/model/policy')
const { encrypt } = await import('@/shared/lib/crypto-js')
const { obtainAppPasscode } = await import('../model/app-passcode')
const { addCreatedWallet } = await import('../model/useCreateWallet')
const { importWithPasscode } = await import('../model/useImportWallet')
const { changePasscode } = await import('../model/changePasscode')

const WALLETS = 'wallet-storage'
const HASH = 'passcode-storage'
const P1 = '111111'
const P2 = '222222'
const PHRASE_A = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const PHRASE_B = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const addressOf = (phrase: string) => TronWeb.fromMnemonic(phrase).address
const balances = { TRX: 0, USDT: 0 }

const storedWallets = () => (JSON.parse(storage.data.get(WALLETS) ?? '{"addresses":[]}').addresses as Array<{ address: string, encryptedMnemonic: string, previousEncryptedMnemonics?: string[] }>)
const storedHash = () => JSON.parse(storage.data.get(HASH) ?? 'null') as string | null
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

/** What the unlock screen does: the hash check, then the session holds the passcode. */
function unlock(passcode: string) {
  const hash = storedHash()
  if (md5(passcode) !== hash)
    throw new Error('wrong passcode')
  useAuthStore.getState().set({ passcode, isAuthenticated: true, hashedPasscode: hash, passcodeRead: 'found' })
}
function lock() {
  useAuthStore.getState().set({ passcode: null, isAuthenticated: false })
}
/** Every stored in-app wallet decrypts with `passcode` to a phrase that derives its own address. */
function allOpenWith(passcode: string) {
  return storedWallets().every((w) => {
    const phrase = tryDecrypt(w.encryptedMnemonic, passcode)
    return phrase !== null && addressOf(phrase) === w.address
  })
}

async function seed(wallets: Array<{ phrase: string, passcode: string }>, hashOf: string | null) {
  storage.data.set(WALLETS, JSON.stringify({
    activeIndex: 0,
    addresses: wallets.map((w, i) => ({ name: `W${i}`, address: addressOf(w.phrase), balances, encryptedMnemonic: encrypt(w.phrase, w.passcode) })),
  }))
  if (hashOf)
    storage.data.set(HASH, JSON.stringify(md5(hashOf)))
  await useWalletStore.getState().loadWallets()
  useAuthStore.getState().set({
    hashedPasscode: hashOf ? md5(hashOf) : null,
    passcodeRead: hashOf ? 'found' : 'none',
    passcode: null,
    isAuthenticated: false,
  })
}

beforeEach(() => {
  storage.data.clear()
  storage.state.failWrites.clear()
  storage.state.writes = []
  useWalletStore.getState().resetStore()
  useAuthStore.getState().resetStore()
})

describe('the old behaviour (before this fix) could lose keys', () => {
  it('setup over an existing passcode left wallet A under P1 while the hash moved to P2', async () => {
    // Old kernel: authenticate({actionType:'setup'}) opened setup although a
    // hash existed, and every successful screen wrote the hash it accepted.
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    const oldTarget = 'setup' // `/passcode-${requiresSetup ? 'setup' : actionType}` with actionType 'setup'
    expect(oldTarget).toBe('setup')
    storage.data.set(HASH, JSON.stringify(md5(P2))) // old handlePasscodeSuccess: saveHashedPasscodeToStorage(P2)
    await useWalletStore.getState().addNewWallet({ address: addressOf(PHRASE_B), encryptedMnemonic: encrypt(PHRASE_B, P2) })
    await flush()

    // Next launch: only P2 passes the unlock screen, and P2 does not open A.
    expect(() => unlock(P1)).toThrow('wrong passcode')
    unlock(P2)
    expect(tryDecrypt(storedWallets()[0].encryptedMnemonic, P2)).toBeNull()
    expect(lockedWalletAddresses(useWalletStore.getState().addresses, P2)).toEqual([addressOf(PHRASE_A)])
    // Without a recovery phrase backup, wallet A was unreachable in the app.
  })

  it('change passcode (Settings ▸ Security) wrote only the new hash: every wallet became unreadable', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P1 }], P1)
    storage.data.set(HASH, JSON.stringify(md5(P2))) // old PasscodeUpdate → _onPasscodeSuccess → hash only
    unlock(P2)
    expect(lockedWalletAddresses(useWalletStore.getState().addresses, P2)).toHaveLength(2)
  })

  it('a biometry token for another passcode unlocked and its hash was written (old success path)', () => {
    // Fixed: only first-time setup writes a hash; unlock/confirm never does.
    expect(successWritesHash('/passcode-setup')).toBe(true)
    for (const path of ['/passcode-request', '/passcode-startup', '/passcode-update', '/'])
      expect(successWritesHash(path)).toBe(false)
  })
})

describe('one app passcode', () => {
  it('setup is offered only when no passcode exists', () => {
    expect(passcodeAction('none', 'setup')).toBe('setup')
    expect(passcodeAction('none', 'request')).toBe('setup')
    expect(passcodeAction('found', 'setup')).toBe('request')
    expect(passcodeAction('pending', 'setup')).toBe('request')
    expect(passcodeAction('unreadable', 'setup')).toBe('request')
    expect(passcodeAction('found', 'update')).toBe('update')
  })

  it('create wallet 1 → add wallet 2 without a new passcode → lock → unlock → both decrypt', async () => {
    // Wallet 1: first-time setup stores the hash of P1.
    await seed([], null)
    storage.data.set(HASH, JSON.stringify(md5(P1)))
    unlock(P1)
    expect(await addCreatedWallet({ passcode: P1 })).toBe(true)
    await flush()

    // Wallet 2 while unlocked: the session passcode, no screen at all.
    const authenticate = vi.fn(async () => P2)
    const passcode = await obtainAppPasscode(authenticate, '/seed-phrase')
    expect(authenticate).not.toHaveBeenCalled()
    expect(passcode).toBe(P1)
    expect(await addCreatedWallet({ passcode })).toBe(true)
    await flush()

    lock()
    unlock(P1)
    expect(storedWallets()).toHaveLength(2)
    expect(allOpenWith(P1)).toBe(true)
    expect(storedHash()).toBe(md5(P1))
  })

  it('while locked, adding a wallet asks for the CURRENT passcode (request, never setup)', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    const authenticate = vi.fn(async ({ actionType }: { actionType?: string } = {}) => {
      // What the kernel routes to:
      expect(passcodeAction(useAuthStore.getState().passcodeRead, actionType as 'setup')).toBe('request')
      return P1
    })
    expect(await obtainAppPasscode(authenticate, '/wallet-import')).toBe(P1)
    expect(authenticate).toHaveBeenCalledOnce()
  })

  it('import with an existing passcode encrypts the new wallet with it', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    unlock(P1)
    expect(await importWithPasscode(PHRASE_B, P1)).toBe('added')
    await flush()
    lock()
    unlock(P1)
    expect(storedWallets().map(w => w.address)).toEqual([addressOf(PHRASE_A), addressOf(PHRASE_B)])
    expect(allOpenWith(P1)).toBe(true)
  })

  it('importing a wallet that is already here adds no second entry and rewrites nothing', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    const before = storage.data.get(WALLETS)
    expect(await importWithPasscode(PHRASE_A, P1)).toBe('existing')
    await flush()
    expect(storedWallets()).toHaveLength(1)
    expect(storedWallets()[0].encryptedMnemonic).toBe(JSON.parse(before!).addresses[0].encryptedMnemonic)
  })

  it('a wrong passcode on add writes nothing (create and import)', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    const before = storage.data.get(WALLETS)
    storage.state.writes = []
    await expect(addCreatedWallet({ passcode: P2 })).rejects.toMatchObject({ code: 'WRONG_PASSCODE' })
    await expect(importWithPasscode(PHRASE_B, P2)).rejects.toBeInstanceOf(VaultError)
    await flush()
    expect(storage.state.writes).toEqual([])
    expect(storage.data.get(WALLETS)).toBe(before)
    expect(storedHash()).toBe(md5(P1))
    expect(useWalletStore.getState().addresses).toHaveLength(1)
  })

  it('a passcode that matches the hash but opens no existing wallet is refused (nothing written)', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P2)
    await expect(addCreatedWallet({ passcode: P2 })).rejects.toMatchObject({ code: 'WALLETS_LOCKED' })
    await flush()
    expect(storedWallets()).toHaveLength(1)
  })

  it('the stored wallet never carries the passcode', async () => {
    await seed([], null)
    storage.data.set(HASH, JSON.stringify(md5(P1)))
    unlock(P1)
    await addCreatedWallet({ passcode: P1, name: 'Mine' })
    await flush()
    expect(storage.data.get(WALLETS)).not.toContain(P1)
    expect(storage.data.get(WALLETS)).toContain('Mine')
  })
})

describe('recovery: legacy state (wallet A under P1, wallet B and the hash under P2)', () => {
  beforeEach(async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P2 }], P2)
    unlock(P2)
  })

  it('a is marked locked, kept, and "Unlock with old passcode" re-encrypts it with P2', async () => {
    const a = useWalletStore.getState().addresses[0]
    const originalBlob = a.encryptedMnemonic!
    expect(lockedWalletAddresses(useWalletStore.getState().addresses, P2)).toEqual([a.address])

    // A wrong old passcode changes nothing.
    expect(planUnlockWithOldPasscode(a as never, '999999', P2)).toBeNull()
    expect(storedWallets()[0].encryptedMnemonic).toBe(originalBlob)

    const plan = planUnlockWithOldPasscode(a as never, P1, P2)!
    await useWalletStore.getState().rekeyWallets([plan])
    await flush()

    expect(allOpenWith(P2)).toBe(true)
    expect(lockedWalletAddresses(useWalletStore.getState().addresses, P2)).toEqual([])
    // Nothing lost: the P1 blob is kept and still opens with P1.
    expect(storedWallets()[0].previousEncryptedMnemonics).toEqual([originalBlob])
    expect(tryDecrypt(storedWallets()[0].previousEncryptedMnemonics![0], P1)).toBe(PHRASE_A)
    // Survives a reload (the schema keeps the field).
    await useWalletStore.getState().loadWallets()
    expect(useWalletStore.getState().addresses[0].previousEncryptedMnemonics).toEqual([originalBlob])
  })

  it('"Restore with recovery phrase" re-encrypts the same entry (no duplicate, old blob kept)', async () => {
    const originalBlob = storedWallets()[0].encryptedMnemonic
    expect(await importWithPasscode(PHRASE_A, P2)).toBe('restored')
    await flush()
    expect(storedWallets()).toHaveLength(2)
    expect(allOpenWith(P2)).toBe(true)
    expect(storedWallets()[0].previousEncryptedMnemonics).toEqual([originalBlob])
  })

  it('a failed write during recovery changes nothing', async () => {
    const before = storage.data.get(WALLETS)
    storage.state.failWrites.add(WALLETS)
    const a = useWalletStore.getState().addresses[0]
    await expect(useWalletStore.getState().rekeyWallets([planUnlockWithOldPasscode(a as never, P1, P2)!])).rejects.toThrow()
    expect(storage.data.get(WALLETS)).toBe(before)
    expect(useWalletStore.getState().addresses[0].encryptedMnemonic).toBe(a.encryptedMnemonic)
  })
})

describe('change passcode re-encrypts every wallet atomically', () => {
  it('all wallets open with the new passcode, the hash follows, old blobs kept', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P1 }], P1)
    unlock(P1)
    await changePasscode(P1, P2)
    await flush()
    expect(storedHash()).toBe(md5(P2))
    expect(allOpenWith(P2)).toBe(true)
    expect(storedWallets().every(w => w.previousEncryptedMnemonics?.length === 1)).toBe(true)
  })

  it('wrong current passcode: nothing written', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    storage.state.writes = []
    await expect(changePasscode('999999', P2)).rejects.toMatchObject({ code: 'WRONG_PASSCODE' })
    expect(storage.state.writes).toEqual([])
  })

  it('the wallet write fails: nothing written, the old passcode still opens everything', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P1 }], P1)
    storage.state.failWrites.add(WALLETS)
    await expect(changePasscode(P1, P2)).rejects.toThrow()
    expect(storedHash()).toBe(md5(P1))
    expect(allOpenWith(P1)).toBe(true)
  })

  it('the hash write fails: wallets are put back under the old passcode', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P1 }], P1)
    storage.state.failWrites.add(HASH)
    await expect(changePasscode(P1, P2)).rejects.toThrow()
    await flush()
    expect(storedHash()).toBe(md5(P1))
    expect(allOpenWith(P1)).toBe(true)
    // The P2 blobs were kept too: nothing is ever dropped.
    expect(storedWallets().every(w => tryDecrypt(w.previousEncryptedMnemonics!.at(-1), P2) !== null)).toBe(true)
  })
})
