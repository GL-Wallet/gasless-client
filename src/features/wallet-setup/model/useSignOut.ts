import { useAppSettingsStore } from '@/entities/app-settings'
import { useUserStore } from '@/entities/user'
import { useWalletStore } from '@/entities/wallet'
import { cloudStorage } from '@/shared/lib/telegram'

export function useSignOut() {
  const resetWalletStore = useWalletStore(store => store.resetStore)
  const resetUserStore = useUserStore(store => store.resetStore)
  const resetAppSettingsStore = useAppSettingsStore(
    store => store.resetStore,
  )

  const signOut = async () => {
    resetWalletStore()
    resetUserStore()
    resetAppSettingsStore({ isNewest: false })

    const keys = await cloudStorage.getKeys()

    await Promise.all(keys.map(key => cloudStorage.deleteItem(key)))
  }

  return {
    signOut,
  }
}
