import type { Wallet } from '../model/types'
import { useWalletStore } from '../model/store'

export function useWallet(): Wallet {
  const { activeIndex, addresses } = useWalletStore(store => ({
    activeIndex: store.activeIndex,
    addresses: store.addresses,
  }))

  // `addresses[activeIndex]` is empty while the store hydrates from storage, so this can be
  // undefined at runtime despite the `Wallet` return type. Callers behind `withWallet()` are
  // guarded, but a screen that renders concurrently with hydration must not read `.address`
  // unguarded (ActivityPage did, and threw). Widening the type would touch ~20 money-path
  // files; that is its own change, not a drive-by.
  const wallet = addresses[activeIndex]

  return wallet
}
