import { describe, expect, it, vi } from 'vitest'

// `wallet-ui` "A failed balance read is never shown as a zero balance": the read
// answers null on a transport failure, and the store must keep the last good figure
// instead of writing zeros over it.
const tron = vi.hoisted(() => ({ fetchBalances: vi.fn() }))
vi.mock('@/kernel/cloud-storage', () => ({
  cloudStorageService: {
    isTelegram: true,
    async read() {
      return { value: null }
    },
    async set() {},
  },
}))
vi.mock('@/kernel/signer', () => ({ disconnectWallet: vi.fn(), isExternalKind: (k: string) => k !== 'mnemonic' }))
vi.mock('@/kernel/tron', () => ({ tronService: tron }))
vi.mock('@/kernel/web-auth', () => ({ clearWebSession: vi.fn(), getWebSession: () => null }))
vi.mock('../model/utils', () => ({ getPrivateKeyAsync: async () => null }))

const { useWalletStore } = await import('../model/store')

const ADDRESS = 'TConnectedBalanceReadTest'

function seed(balances: { TRX: number, USDT: number }) {
  useWalletStore.setState({
    activeIndex: 0,
    addresses: [{ kind: 'tronlink', address: ADDRESS, name: 'Link', balances } as never],
  })
}

const stored = () => useWalletStore.getState().addresses[0].balances

describe('fetchWalletBalances (wallet-ui: a failed read is not a zero balance)', () => {
  it('keeps the last known figure and reports failure when the read fails', async () => {
    seed({ TRX: 42.5, USDT: 1250.75 })
    tron.fetchBalances.mockResolvedValueOnce(null)

    const ok = await useWalletStore.getState().fetchWalletBalances(ADDRESS)

    expect(ok).toBe(false)
    expect(stored()).toEqual({ TRX: 42.5, USDT: 1250.75 })
  })

  it('replaces the figure once a read succeeds again', async () => {
    seed({ TRX: 0, USDT: 0 })
    tron.fetchBalances.mockResolvedValueOnce({ TRX: 42.5, USDT: 1250.75 })

    const ok = await useWalletStore.getState().fetchWalletBalances(ADDRESS)

    expect(ok).toBe(true)
    expect(stored()).toEqual({ TRX: 42.5, USDT: 1250.75 })
  })
})
