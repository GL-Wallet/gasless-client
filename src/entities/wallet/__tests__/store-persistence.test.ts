import { beforeEach, describe, expect, it, vi } from 'vitest'

const storage = vi.hoisted(() => {
  const data = new Map<string, string>()
  return {
    data,
    failReads: false,
    service: {
      isTelegram: true,
      async read(key: string) {
        if (storage.failReads)
          throw new Error('CloudStorage unavailable')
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

const { useWalletStore, WalletDataCorruptError } = await import('../model/store')
const { CONNECTED_WALLETS_STORAGE_KEY, WALLET_STORAGE_KEY } = await import('../constants')

const balances = { TRX: 0, USDT: 0 }
const legacyWallet = (n: number) => ({ name: `Wallet ${n}`, address: `TMnemonic${n}`, balances, encryptedMnemonic: `enc${n}` })
const stored = (key: string) => JSON.parse(storage.data.get(key) ?? 'null')
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

describe('wallet storage (spec 007)', () => {
  beforeEach(() => {
    useWalletStore.getState().resetStore()
    storage.data.clear()
    storage.failReads = false
    storage.service.isTelegram = true
  })

  it('reads the pre-007 format and keeps writing it for mnemonic wallets', async () => {
    storage.data.set(WALLET_STORAGE_KEY, JSON.stringify({ activeIndex: 1, addresses: [legacyWallet(1), legacyWallet(2)] }))
    await useWalletStore.getState().loadWallets()
    expect(useWalletStore.getState().addresses.map(w => w.kind)).toEqual(['mnemonic', 'mnemonic'])
    expect(useWalletStore.getState().activeIndex).toBe(1)

    await useWalletStore.getState().addNewWallet({ kind: 'tronlink', address: 'TConnected1', name: 'TronLink' } as never)
    await flush()

    // The legacy key: same shape as before 007, no connected wallet, no `kind`.
    const legacy = stored(WALLET_STORAGE_KEY)
    expect(legacy.addresses).toHaveLength(2)
    expect(legacy.addresses.every((w: Record<string, unknown>) => w.encryptedMnemonic && !('kind' in w))).toBe(true)
    expect(legacy.activeIndex).toBe(0) // the active one is connected: an old app falls back to the first
    const connected = stored(CONNECTED_WALLETS_STORAGE_KEY)
    expect(connected.addresses.map((w: { address: string }) => w.address)).toEqual(['TConnected1'])
    expect(connected.active).toEqual({ address: 'TConnected1', kind: 'tronlink' })

    // Reload restores the connected wallet as active.
    useWalletStore.setState({ addresses: [], activeIndex: 0 })
    await flush()
    storage.data.set(WALLET_STORAGE_KEY, JSON.stringify(legacy))
    storage.data.set(CONNECTED_WALLETS_STORAGE_KEY, JSON.stringify(connected))
    await useWalletStore.getState().loadWallets()
    const state = useWalletStore.getState()
    expect(state.addresses[state.activeIndex].address).toBe('TConnected1')
  })

  it('keeps entries it does not understand and writes them back', async () => {
    const future = { address: 'TFuture', kind: 'ledger-usb', balances }
    storage.data.set(WALLET_STORAGE_KEY, JSON.stringify({ activeIndex: 0, addresses: [legacyWallet(1)] }))
    storage.data.set(CONNECTED_WALLETS_STORAGE_KEY, JSON.stringify({ active: null, addresses: [future] }))
    await useWalletStore.getState().loadWallets()
    expect(useWalletStore.getState().addresses).toHaveLength(1)
    useWalletStore.getState().setActiveWallet(0)
    await flush()
    expect(stored(CONNECTED_WALLETS_STORAGE_KEY).addresses).toEqual([future])
    expect(stored(WALLET_STORAGE_KEY).addresses).toHaveLength(1)
  })

  it('never writes after a failed read (no wipe on a CloudStorage error)', async () => {
    storage.data.set(WALLET_STORAGE_KEY, JSON.stringify({ activeIndex: 0, addresses: [legacyWallet(1)] }))
    storage.failReads = true
    // Startup shows Retry (Loaders) instead of an empty wallet list.
    await expect(useWalletStore.getState().loadWallets()).rejects.toThrow('CloudStorage unavailable')
    expect(useWalletStore.getState().addresses).toEqual([])
    useWalletStore.getState().setActiveWallet(0)
    await flush()
    expect(stored(WALLET_STORAGE_KEY).addresses).toHaveLength(1)
    expect(storage.data.has(CONNECTED_WALLETS_STORAGE_KEY)).toBe(false)
  })

  it('on the web stores connected wallets only and never touches the legacy key', async () => {
    storage.service.isTelegram = false
    await useWalletStore.getState().loadWallets()
    await useWalletStore.getState().addNewWallet({ kind: 'tronlink', address: 'TWeb', name: 'TronLink' } as never)
    await expect(useWalletStore.getState().addNewWallet({ kind: 'mnemonic', address: 'TM', encryptedMnemonic: 'x' } as never)).rejects.toThrow()
    await flush()
    expect(storage.data.has(WALLET_STORAGE_KEY)).toBe(false)
    expect(stored(CONNECTED_WALLETS_STORAGE_KEY).addresses).toHaveLength(1)
  })

  it('damaged wallet data is its own error (no endless Retry) and is never overwritten', async () => {
    storage.data.set(WALLET_STORAGE_KEY, '{not json')
    await expect(useWalletStore.getState().loadWallets()).rejects.toBeInstanceOf(WalletDataCorruptError)
    await useWalletStore.getState().addNewWallet({ name: 'x', address: 'TX', balances, encryptedMnemonic: 'e' } as never).catch(() => {})
    await flush()
    expect(storage.data.get(WALLET_STORAGE_KEY)).toBe('{not json')
  })

  it('a wallet list of the wrong shape is damaged data too', async () => {
    storage.data.set(WALLET_STORAGE_KEY, JSON.stringify({ addresses: 'nope' }))
    await expect(useWalletStore.getState().loadWallets()).rejects.toBeInstanceOf(WalletDataCorruptError)
  })

  it('a read error stays a plain (retryable) error', async () => {
    storage.failReads = true
    const error = await useWalletStore.getState().loadWallets().catch(e => e)
    expect(error).not.toBeInstanceOf(WalletDataCorruptError)
  })
})
