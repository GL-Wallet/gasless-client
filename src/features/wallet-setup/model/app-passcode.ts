import type { Wallet } from '@/entities/wallet'
import type { AuthParams } from '@/kernel/auth'
import { assertAppPasscode, VaultError } from '@/entities/wallet'
import { getPasscode, useAuthStore } from '@/kernel/auth'
import i18n from '@/shared/lib/i18n'
import toast from 'react-hot-toast'
import { navigate } from 'wouter/use-browser-location'

type Authenticate = (params?: AuthParams) => Promise<string>

/**
 * The passcode a new wallet is encrypted with: ONE app passcode.
 * - A passcode exists and the app is unlocked: the session passcode (no screen).
 * - A passcode exists, locked: the unlock screen (never setup).
 * - No passcode yet: setup (first wallet).
 * `redirectTo` is where the flow continues once the passcode is known.
 * Back on the passcode screen rejects with AuthCancelledError after `onCancel`
 * ran; nothing is stored.
 */
export async function obtainAppPasscode(authenticate: Authenticate, redirectTo?: string, onCancel?: () => void): Promise<string> {
  const { passcodeRead } = useAuthStore.getState()
  const session = getPasscode()
  if (passcodeRead === 'found' && session) {
    if (redirectTo)
      navigate(redirectTo)
    return session
  }
  // The kernel turns "setup" into "enter your passcode" whenever one exists.
  return authenticate({ actionType: 'setup', redirectTo, onCancel })
}

/**
 * Checks `passcode` against the stored hash AND by opening an existing wallet
 * before a new phrase is encrypted with it. Throws VaultError; writes nothing.
 */
export function checkPasscodeForNewWallet(passcode: string | null | undefined, wallets: Wallet[]): string {
  return assertAppPasscode(passcode, useAuthStore.getState().hashedPasscode, wallets)
}

/** One short message per VaultError; anything else is the generic one. */
export function toastAddWalletError(error: unknown) {
  if (error instanceof VaultError) {
    const text = {
      WRONG_PASSCODE: i18n.t('wallet.vault.wrongPasscode', 'That isn’t this app’s passcode. Nothing was saved.'),
      NO_HASH: i18n.t('wallet.vault.noHash', 'Couldn’t check your passcode. Nothing was saved. Try again.'),
      WALLETS_LOCKED: i18n.t('wallet.vault.walletsLocked', 'Your wallets are locked with a previous passcode. Unlock them in More ▸ Wallets first. Nothing was saved.'),
      ROUND_TRIP_FAILED: i18n.t('wallet.vault.roundTrip', 'Couldn’t encrypt the wallet safely. Nothing was saved. Try again.'),
      WRONG_WALLET: i18n.t('wallet.vault.wrongWallet', 'This recovery phrase is for a different wallet. Nothing was changed.'),
    }[error.code]
    toast.error(text)
    return
  }
  toast.error(i18n.t('wallet.vault.generic', 'Something went wrong. Nothing was saved.'))
}
