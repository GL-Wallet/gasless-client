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

const { readWalletArchive, useWalletStore } = await import('@/entities/wallet/model/store')
const { lockedWalletAddresses, planUnlockWithOldPasscode, tryDecrypt, VaultError } = await import('@/entities/wallet/model/vault')
const { useAuthStore } = await import('@/kernel/auth/model/store')
const { passcodeAction, successWritesHash } = await import('@/kernel/auth/model/policy')
const { encrypt } = await import('@/shared/lib/crypto-js')
const { obtainAppPasscode } = await import('../model/app-passcode')
const { addCreatedWallet } = await import('../model/useCreateWallet')
const { importWithPasscode } = await import('../model/useImportWallet')
const { changePasscode } = await import('../model/changePasscode')
const { decryptCheckKey } = await import('@/features/social/checks/model/store')

const WALLETS = 'wallet-storage'
const HASH = 'passcode-storage'
const P1 = '111111'
const P2 = '222222'
const PHRASE_A = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
const PHRASE_B = 'legal winner thank year wave sausage worth useful legal winner thank yellow'
const addressOf = (phrase: string) => TronWeb.fromMnemonic(phrase).address
const balances = { TRX: 0, USDT: 0 }

const storedWallets = () => (JSON.parse(storage.data.get(WALLETS) ?? '{"addresses":[]}').addresses as Array<{ address: string, encryptedMnemonic: string }>)
const archiveOf = (address: string) => JSON.parse(storage.data.get(`wallet-archive_${address}`) ?? '[]') as string[]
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
  storage.state.failReads.clear()
  storage.state.beforeWrite = null
  storage.state.writes = []
  useWalletStore.getState().resetStore()
  useAuthStore.getState().resetStore()
})

describe('the old behaviour (before this fix) could lose keys', () => {
  // The old kernel opened setup for authenticate({ actionType: 'setup' }) even
  // when a hash existed, and every successful passcode screen wrote the hash
  // of the code it accepted. These tests replay the storage writes that flow
  // made and show what the next launch could open.
  it('adding wallet #2 with a new passcode P2 left wallet A under P1 while the hash moved to P2', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    storage.data.set(HASH, JSON.stringify(md5(P2)))
    await useWalletStore.getState().addNewWallet({ address: addressOf(PHRASE_B), encryptedMnemonic: encrypt(PHRASE_B, P2) })
    await flush()

    expect(() => unlock(P1)).toThrow('wrong passcode')
    unlock(P2)
    expect(tryDecrypt(storedWallets()[0].encryptedMnemonic, P2)).toBeNull()
    expect(lockedWalletAddresses(useWalletStore.getState().addresses, P2)).toEqual([addressOf(PHRASE_A)])
  })

  it('change passcode wrote only the new hash: every wallet became unreadable', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P1 }], P1)
    storage.data.set(HASH, JSON.stringify(md5(P2)))
    unlock(P2)
    expect(lockedWalletAddresses(useWalletStore.getState().addresses, P2)).toHaveLength(2)
  })

  it('now: setup is unreachable while a hash exists and only first-time setup writes a hash', () => {
    expect(passcodeAction('found', 'setup')).toBe('request')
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
    // Nothing lost: the P1 blob is archived in its own key and still opens with P1.
    expect(archiveOf(a.address)).toEqual([originalBlob])
    expect(tryDecrypt(archiveOf(a.address)[0], P1)).toBe(PHRASE_A)
    // A reload keeps both (the archive is a key no wallet-list write touches).
    await useWalletStore.getState().loadWallets()
    expect(allOpenWith(P2)).toBe(true)
    expect(await readWalletArchive(a.address)).toEqual([originalBlob])
  })

  it('"Restore with recovery phrase" re-encrypts the same entry (no duplicate, old blob kept)', async () => {
    const originalBlob = storedWallets()[0].encryptedMnemonic
    expect(await importWithPasscode(PHRASE_A, P2)).toBe('restored')
    await flush()
    expect(storedWallets()).toHaveLength(2)
    expect(allOpenWith(P2)).toBe(true)
    expect(archiveOf(addressOf(PHRASE_A))).toEqual([originalBlob])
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
    expect(storedWallets().every(w => archiveOf(w.address).length === 1 && tryDecrypt(archiveOf(w.address)[0], P1) !== null)).toBe(true)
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
    // The P2 blobs were archived too: nothing is ever dropped.
    expect(storedWallets().every(w => tryDecrypt(archiveOf(w.address).at(-1), P2) !== null)).toBe(true)
  })
})

describe('review findings', () => {
  it('a failed write on add: the wallet is not added (its phrase is never shown unsaved)', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    storage.state.failWrites.add(WALLETS)
    await expect(addCreatedWallet({ passcode: P1 })).rejects.toThrow()
    expect(useWalletStore.getState().addresses).toHaveLength(1)
  })

  it('a wallet another device stored meanwhile is kept by add and by re-encryption', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    const box = JSON.parse(storage.data.get(WALLETS)!)
    box.addresses.push({ name: 'Phone', address: addressOf(PHRASE_B), balances, encryptedMnemonic: encrypt(PHRASE_B, P1) })
    storage.data.set(WALLETS, JSON.stringify(box))
    unlock(P1)
    await addCreatedWallet({ passcode: P1 })
    await flush()
    expect(storedWallets().map(w => w.address)).toContain(addressOf(PHRASE_B))
    expect(storedWallets()).toHaveLength(3)
    await changePasscode(P1, P2)
    await flush()
    expect(storedWallets()).toHaveLength(3)
    expect(allOpenWith(P2)).toBe(true)
  })

  it('a wallet added while a re-encryption waits is not dropped', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P2 }], P1)
    unlock(P1)
    const b = useWalletStore.getState().addresses[1]
    const plan = planUnlockWithOldPasscode(b as never, P2, P1)!
    const add = addCreatedWallet({ passcode: P1 })
    const rekey = useWalletStore.getState().rekeyWallets([plan])
    await Promise.all([add, rekey])
    await flush()
    expect(storedWallets()).toHaveLength(3)
    expect(allOpenWith(P1)).toBe(true)
  })

  it('duplicate entries of one address (older builds) are re-encrypted together, both blobs archived', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_A, passcode: P2 }], P1)
    unlock(P1)
    await changePasscode(P1, '333333')
    await flush()
    expect(storedWallets()).toHaveLength(2)
    expect(allOpenWith('333333')).toBe(true)
    const archive = archiveOf(addressOf(PHRASE_A))
    expect(archive.some(b => tryDecrypt(b, P1) === PHRASE_A)).toBe(true)
    expect(archive.some(b => tryDecrypt(b, P2) === PHRASE_A)).toBe(true)
  })

  it('change passcode leaves a wallet the old passcode does not open untouched', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: '999999' }], P1)
    unlock(P1)
    const lockedBlob = storedWallets()[1].encryptedMnemonic
    await changePasscode(P1, P2)
    await flush()
    expect(storedWallets()[1].encryptedMnemonic).toBe(lockedBlob)
    expect(tryDecrypt(storedWallets()[0].encryptedMnemonic, P2)).toBe(PHRASE_A)
  })

  it('change passcode re-encrypts check keys; they open with either passcode', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    const key = 'ab'.repeat(32)
    storage.data.set('chk_TCheck1', JSON.stringify({ address: 'TCheck1', encKey: encrypt(key, P1), amount: 5, createdAt: 1, status: 'funded' }))
    unlock(P1)
    await changePasscode(P1, P2)
    const check = JSON.parse(storage.data.get('chk_TCheck1')!)
    expect(decryptCheckKey(check, P2)).toBe(key)
    expect(decryptCheckKey(check, P1)).toBe(key)
    expect(() => decryptCheckKey(check, '999999')).toThrow()
  })

  it('the hash write errors but landed: the change stands (no rollback to a hash that is gone)', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    unlock(P1)
    const real = storage.service.backend.setItem
    storage.service.backend.setItem = async (k: string, v: string) => {
      await real(k, v)
      if (k === HASH)
        throw new Error('timeout after write')
    }
    try {
      await changePasscode(P1, P2)
    }
    finally {
      storage.service.backend.setItem = real
    }
    await flush()
    expect(storedHash()).toBe(md5(P2))
    expect(allOpenWith(P2)).toBe(true)
  })

  it('restore with the phrase works even when every wallet is locked', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P2)
    unlock(P2)
    expect(await importWithPasscode(PHRASE_A, P2)).toBe('restored')
    await flush()
    expect(allOpenWith(P2)).toBe(true)
  })

  it('a storage read error on re-encryption writes nothing', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    unlock(P1)
    storage.state.failReads.add(WALLETS)
    storage.state.writes = []
    await expect(changePasscode(P1, P2)).rejects.toThrow()
    expect(storage.state.writes).toEqual([])
    expect(storedHash()).toBe(md5(P1))
  })

  it('the archive stays under the 4096-character CloudStorage limit (oldest dropped only when full)', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    unlock(P1)
    let current = P1
    for (let i = 0; i < 30; i++) {
      const next = String(300000 + i)
      useAuthStore.getState().set({ hashedPasscode: md5(current) })
      await changePasscode(current, next)
      current = next
    }
    const raw = storage.data.get(`wallet-archive_${addressOf(PHRASE_A)}`)!
    expect(raw.length).toBeLessThanOrEqual(4096)
    expect(storage.data.get(WALLETS)!.length).toBeLessThan(1000)
    expect(allOpenWith(current)).toBe(true)
  })
})

describe('re-encryption never drops a blob another device changed', () => {
  it('a wallet outside the plan whose stored blob changed meanwhile: that blob is archived before the list is written', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }, { phrase: PHRASE_B, passcode: P2 }], P2)
    // Another device re-encrypted wallet B meanwhile (a blob this session never saw).
    const list = JSON.parse(storage.data.get(WALLETS)!)
    const otherDevice = encrypt(PHRASE_B, '333333')
    list.addresses[1].encryptedMnemonic = otherDevice
    storage.data.set(WALLETS, JSON.stringify(list))
    const a = useWalletStore.getState().addresses[0]
    await useWalletStore.getState().rekeyWallets([planUnlockWithOldPasscode(a as never, P1, P2)!])
    expect(archiveOf(addressOf(PHRASE_B))).toContain(otherDevice)
    // And the newer blob stays in the list (not rolled back to this session's).
    expect(storedWallets().find(w => w.address === addressOf(PHRASE_B))!.encryptedMnemonic).toBe(otherDevice)
  })
})

describe('review round 2', () => {
  it('an edit queued during a strict add never writes an older list over it', async () => {
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    unlock(P1)
    let renamed = false
    storage.state.beforeWrite = (key) => {
      // While the strict write is in flight, another edit lands in the store.
      if (key === WALLETS && !renamed) {
        renamed = true
        useWalletStore.getState().renameWallet(0, 'Renamed')
      }
    }
    await addCreatedWallet({ passcode: P1 })
    await flush()
    await flush()
    expect(storedWallets()).toHaveLength(2)
  })

  it('archiving before sign-out reads the stored list (wallets this session never loaded included) and fails loudly', async () => {
    const { archiveAllWalletBlobs } = await import('@/entities/wallet/model/store')
    await seed([{ phrase: PHRASE_A, passcode: P1 }], P1)
    // Wallet B was stored by another device after this session read the list.
    const box = JSON.parse(storage.data.get(WALLETS)!)
    box.addresses.push({ name: 'Phone', address: addressOf(PHRASE_B), balances, encryptedMnemonic: encrypt(PHRASE_B, P2) })
    storage.data.set(WALLETS, JSON.stringify(box))
    await archiveAllWalletBlobs()
    expect(archiveOf(addressOf(PHRASE_A))).toHaveLength(1)
    expect(archiveOf(addressOf(PHRASE_B))).toHaveLength(1)
    storage.state.failReads.add(WALLETS)
    await expect(archiveAllWalletBlobs()).rejects.toThrow()
  })
})
