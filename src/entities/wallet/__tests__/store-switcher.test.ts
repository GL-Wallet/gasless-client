import { beforeEach, describe, expect, it, vi } from 'vitest'

// Spec 015: rename, reorder (persisted across both storage keys), remove keeps
// the active wallet, undo restores the same entry.
const storage = vi.hoisted(() => {
  const data = new Map<string, string>()
  return {
    data,
    service: {
      isTelegram: true,
      async read(key: string) {
        const raw = data.get(key)
        return { value: raw ? JSON.parse(raw) : null }
      },
      async set(key: string, value: unknown) {
        data.set(key, JSON.stringify(value))
      },
    },
  }
})
vi.mock('@/kernel/cloud-storage', () => ({ cloudStorageService: storage.service }))
vi.mock('@/kernel/signer', () => ({ disconnectWallet: vi.fn(), isExternalKind: (k: string) => k !== 'mnemonic' }))
vi.mock('@/kernel/tron', () => ({ tronService: {} }))
vi.mock('@/kernel/web-auth', () => ({ clearWebSession: vi.fn(), getWebSession: () => null }))
vi.mock('../model/utils', () => ({ getPrivateKey: () => null }))

const { useWalletStore } = await import('../model/store')
const { CONNECTED_WALLETS_STORAGE_KEY, WALLET_STORAGE_KEY } = await import('../constants')

const balances = { TRX: 0, USDT: 0 }
const legacyWallet = (n: number) => ({ name: `Wallet ${n}`, address: `TMnemonic${n}`, balances, encryptedMnemonic: `enc${n}` })
const flush = () => new Promise(resolve => setTimeout(resolve, 0))
const names = () => useWalletStore.getState().addresses.map(w => w.name)
const active = () => useWalletStore.getState().addresses[useWalletStore.getState().activeIndex]?.name

async function loadThree() {
  storage.data.set(WALLET_STORAGE_KEY, JSON.stringify({ activeIndex: 0, addresses: [legacyWallet(1), legacyWallet(2)] }))
  await useWalletStore.getState().loadWallets()
  await useWalletStore.getState().addNewWallet({ kind: 'tronlink', address: 'TConnected1', name: 'Link' } as never)
  await flush()
}

describe('wallet switcher store actions (spec 015)', () => {
  beforeEach(() => {
    useWalletStore.getState().resetStore()
    storage.data.clear()
  })

  it('renames by index, trims, caps the length, ignores empty names', async () => {
    await loadThree()
    useWalletStore.getState().renameWallet(0, '  Savings  ')
    expect(names()[0]).toBe('Savings')
    useWalletStore.getState().renameWallet(0, '   ')
    expect(names()[0]).toBe('Savings')
    useWalletStore.getState().renameWallet(1, 'x'.repeat(40))
    expect(names()[1]).toHaveLength(24)
  })

  it('reorders across in-app and connected wallets, keeps the active one, and the order survives a reload', async () => {
    await loadThree()
    expect(active()).toBe('Link')
    useWalletStore.getState().moveWallet(2, 0)
    expect(names()).toEqual(['Link', 'Wallet 1', 'Wallet 2'])
    expect(active()).toBe('Link')
    await flush()
    // The legacy key still holds only the in-app wallets, in their new order.
    expect(JSON.parse(storage.data.get(WALLET_STORAGE_KEY)!).addresses).toHaveLength(2)
    expect(JSON.parse(storage.data.get(CONNECTED_WALLETS_STORAGE_KEY)!).order).toEqual(['tronlink:TConnected1', 'mnemonic:TMnemonic1', 'mnemonic:TMnemonic2'])

    // A reload: state comes from storage only (the subscriber would persist the reset).
    const saved = new Map(storage.data)
    useWalletStore.setState({ addresses: [], activeIndex: 0 })
    await flush()
    storage.data.clear()
    saved.forEach((v, k) => storage.data.set(k, v))
    await useWalletStore.getState().loadWallets()
    expect(names()).toEqual(['Link', 'Wallet 1', 'Wallet 2'])
    expect(active()).toBe('Link')
  })

  it('removing another wallet keeps the active one; removing the active one selects a neighbour', async () => {
    await loadThree()
    useWalletStore.getState().setActiveWallet(1)
    await useWalletStore.getState().removeWallet(2)
    expect(active()).toBe('Wallet 2')
    await useWalletStore.getState().removeWallet(0)
    expect(active()).toBe('Wallet 2')
    await useWalletStore.getState().removeWallet(0)
    expect(useWalletStore.getState().addresses).toHaveLength(0)
    expect(useWalletStore.getState().activeIndex).toBe(0)
  })

  it('adding the same in-app wallet again selects it instead of duplicating it', async () => {
    // A fixed dev mnemonic (VITE_DEV_MNEMONIC) derives one address: "Create new wallet"
    // must never put the same address in the list twice (it breaks rename, Undo, keys).
    await loadThree()
    const first = useWalletStore.getState().addresses[0]
    await useWalletStore.getState().addNewWallet({
      address: first.address,
      name: 'Copy',
      encryptedMnemonic: 'enc-again',
    } as never)
    await flush()
    expect(useWalletStore.getState().addresses.filter(w => w.address === first.address)).toHaveLength(1)
    expect(useWalletStore.getState().addresses).toHaveLength(3)
    // The existing entry is selected, not renamed or re-encrypted.
    expect(active()).toBe(first.name)
    expect(useWalletStore.getState().addresses[0].encryptedMnemonic).toBe('enc1')
  })

  it('undo puts the very same entry back at its place, never twice', async () => {
    await loadThree()
    const wallet = useWalletStore.getState().addresses[0]
    await useWalletStore.getState().removeWallet(0)
    useWalletStore.getState().restoreWallet(wallet, 0, true)
    useWalletStore.getState().restoreWallet(wallet, 0, true)
    expect(names()).toEqual(['Wallet 1', 'Wallet 2', 'Link'])
    expect(useWalletStore.getState().addresses[0]).toEqual(wallet)
    expect(active()).toBe('Wallet 1')
    await flush()
    expect(JSON.parse(storage.data.get(WALLET_STORAGE_KEY)!).addresses[0].encryptedMnemonic).toBe('enc1')
  })
})
