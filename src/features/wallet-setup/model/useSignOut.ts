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

    // Check keys (spec 003) are random, not derived from the mnemonic: deleting
    // them would make unclaimed checks impossible to reclaim. Keep them.
    await Promise.all(
      keys.filter(key => !key.startsWith('chk_')).map(key => cloudStorage.deleteItem(key)),
    )
  }

  return {
    signOut,
  }
}
