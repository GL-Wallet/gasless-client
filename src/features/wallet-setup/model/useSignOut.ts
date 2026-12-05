import { useAppSettingsStore } from '@/entities/app-settings'
import { useUserStore } from '@/entities/user'
import { archiveAllWalletBlobs, isExternalWallet, useWalletStore } from '@/entities/wallet'
import { WALLET_ARCHIVE_PREFIX } from '@/entities/wallet/constants'
import { useAuthStore } from '@/kernel/auth'
import { cloudStorageService } from '@/kernel/cloud-storage'
import { disconnectWallet, isExternalKind } from '@/kernel/signer'
import { clearWebSession } from '@/kernel/web-auth'
import { biometry } from '@/shared/lib/telegram'
import { useWalletSetupStatus } from './setupStatus'

/**
 * Keys sign-out keeps: wallet archives (encrypted phrases) and any legacy `chk_`
 * check keys, so funds still sitting in an old on-chain check stay recoverable.
 */
export function keptOnSignOut(key: string) {
  return key.startsWith('chk_') || key.startsWith(WALLET_ARCHIVE_PREFIX)
}

/**
 * Signs out of every wallet. Order (zero key loss):
 * 1. every encrypted phrase, stored or in memory, is copied to its archive key
 *    (strict: a failure throws and nothing is deleted);
 * 2. storage is wiped except check keys and archives (strict: a failure throws,
 *    "Couldn't sign out", and the session keeps its wallets);
 * 3. in-memory state is reset, including the session passcode (or a wallet
 *    created next would be encrypted with it while no hash is stored).
 */
export async function signOutAll(): Promise<void> {
  // End connected wallets' sessions too, or the next "Connect" brings them back.
  const kinds = new Set(useWalletStore.getState().addresses.filter(isExternalWallet).map(w => w.kind))
  await Promise.all([...kinds].filter(isExternalKind).map(kind => disconnectWallet(kind)))

  await archiveAllWalletBlobs()

  const keys = await cloudStorageService.backend.getKeys()
  // Archive again right before the wipe: a wallet another device stored since is kept too.
  await archiveAllWalletBlobs()
  // Wallet lists first, the passcode hash last: a wipe that fails midway never
  // leaves wallets stored without the hash they are encrypted under.
  const rank = (k: string) => (k.startsWith('wallet-storage') ? 0 : k === 'passcode-storage' ? 2 : 1)
  for (const key of keys.filter(k => !keptOnSignOut(k)).sort((a, b) => rank(a) - rank(b)))
    await cloudStorageService.backend.deleteItem(key)

  useWalletStore.getState().resetStore()
  useUserStore.getState().resetStore()
  useAppSettingsStore.getState().resetStore({ isNewest: false })
  // The web sign-in token is not under the storage prefix (spec 007).
  clearWebSession()
  useWalletSetupStatus.getState().reset()
  // The biometric token is the old passcode, which opens the archives: forget it.
  try {
    if (!biometry.isMounted() && biometry.isSupported())
      await biometry.mount({ timeout: 3000 })
    if (biometry.isMounted())
      await biometry.updateToken({ token: '' })
  }
  catch {}
  useAuthStore.getState().set({ passcode: null, hashedPasscode: null, isAuthenticated: false, passcodeRead: 'none', requiresSetup: true })
}

export function useSignOut() {
  return { signOut: signOutAll }
}
