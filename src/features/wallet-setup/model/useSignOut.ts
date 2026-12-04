import { useAppSettingsStore } from '@/entities/app-settings'
import { useUserStore } from '@/entities/user'
import { useWalletStore } from '@/entities/wallet'
import { cloudStorageService } from '@/kernel/cloud-storage'
import { clearWebSession } from '@/kernel/web-auth'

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

    // The web sign-in token is not under the storage prefix (spec 007).
    clearWebSession()
    await cloudStorageService.reset()
  }

  return {
    signOut,
  }
}
