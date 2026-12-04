import { useAppSettingsStore } from '@/entities/app-settings'
import { useUserStore } from '@/entities/user'
import { archiveAllWalletBlobs, isExternalWallet, useWalletStore } from '@/entities/wallet'
import { WALLET_ARCHIVE_PREFIX } from '@/entities/wallet/constants'
import { useAuthStore } from '@/kernel/auth'
import { cloudStorageService } from '@/kernel/cloud-storage'
import { disconnectWallet, isExternalKind } from '@/kernel/signer'
import { clearWebSession } from '@/kernel/web-auth'

export function useSignOut() {
  const resetWalletStore = useWalletStore(store => store.resetStore)
  const resetUserStore = useUserStore(store => store.resetStore)
  const resetAppSettingsStore = useAppSettingsStore(
    store => store.resetStore,
  )

  const signOut = async () => {
    // End connected wallets' sessions too, or the next "Connect" brings them back.
    const kinds = new Set(useWalletStore.getState().addresses.filter(isExternalWallet).map(w => w.kind))
    await Promise.all([...kinds].filter(isExternalKind).map(kind => disconnectWallet(kind)))

    // Every encrypted phrase is copied to its archive key first (kept below):
    // a passcode remembered later can still open it.
    // Strict: if that fails, sign-out stops here and nothing is deleted.
    await archiveAllWalletBlobs()

    resetWalletStore()
    resetUserStore()
    resetAppSettingsStore({ isNewest: false })

    // The web sign-in token is not under the storage prefix (spec 007).
    clearWebSession()
    // Check keys (spec 003) are random, not derived from the mnemonic: deleting
    // them would make unclaimed checks impossible to reclaim. Keep them.
    // Wallet archives (encrypted phrases) are kept for the same reason.
    await cloudStorageService.reset(key => !key.startsWith('chk_') && !key.startsWith(WALLET_ARCHIVE_PREFIX))
    // The passcode hash is gone: forget the session passcode too, or a wallet
    // created next would be encrypted with it while no hash is stored.
    useAuthStore.getState().set({ passcode: null, hashedPasscode: null, isAuthenticated: false, passcodeRead: 'none', requiresSetup: true })
  }

  return {
    signOut,
  }
}
