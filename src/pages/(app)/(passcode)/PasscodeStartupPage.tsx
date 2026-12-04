import { useAppSettingsStore } from '@/entities/app-settings'
import { useSignOut } from '@/features/wallet-setup'
import { PasscodeRequired, useAuth } from '@/kernel/auth'

import { ROUTES } from '@/shared/constants/routes'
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

  const handleReset = () => {
    signOut()
    navigate(ROUTES.WALLET_SETUP)
  }

  return (
    <div className="relative flex flex-1 flex-col items-center">
      <PasscodeRequired
        isBiometryEnabled={isBiometryEnabled}
        passcodeHash={_passcodeHash}
        onPasscodeSuccess={passcode => _onPasscodeSuccess(passcode)}
        onSignOut={handleReset}
      />
    </div>
  )
}
