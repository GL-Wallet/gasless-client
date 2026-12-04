import { useAppSettingsStore } from '@/entities/app-settings'
import { healBiometryToken, useSignOut } from '@/features/wallet-setup'
import { PasscodeRequired, useAuth } from '@/kernel/auth'

import { ROUTES } from '@/shared/constants/routes'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/**
 * Unlock (Walt ref-41). Sign out is not on this screen: it lives in the
 * "Forgot passcode?" sheet, behind its own confirm. While the stored passcode
 * cannot be read, PasscodeRequired shows Retry only (sign out would wipe a
 * wallet that is fine).
 */
export function PasscodeStartupPage() {
  const isBiometryEnabled = useAppSettingsStore(
    store => store.isBiometryEnabled,
  )
  const { _passcodeHash, _onPasscodeSuccess } = useAuth()
  const { signOut } = useSignOut()
  const { t } = useTranslation()

  const handleReset = async () => {
    try {
      await signOut()
    }
    catch {
      // The phrases are archived first; a failed wipe keeps them too.
      toast.error(t('auth.signOutFailed2', 'Couldn’t finish signing out. Your recovery phrases are kept. Try again.'))
      return
    }
    // Replace: the lock screen is not a page to come back to.
    navigate(ROUTES.WALLET_SETUP, { replace: true })
  }

  return (
    <div className="relative flex flex-1 flex-col items-center">
      <PasscodeRequired
        isBiometryEnabled={isBiometryEnabled}
        passcodeHash={_passcodeHash}
        onBiometryHeal={(stale, passcode) => void healBiometryToken(stale, passcode)}
        onPasscodeSuccess={passcode => _onPasscodeSuccess(passcode)}
        onSignOut={() => void handleReset()}
      />
    </div>
  )
}
