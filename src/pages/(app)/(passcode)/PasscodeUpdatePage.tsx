import { useAppSettingsStore } from '@/entities/app-settings'
import { toastAddWalletError } from '@/features/wallet-setup/model/app-passcode'
import { changePasscode } from '@/features/wallet-setup/model/changePasscode'
import { PasscodeUpdate, useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { useBiometry } from '@/shared/hooks/useBiometry'
import { useRef } from 'react'
import { navigate } from 'wouter/use-browser-location'

/**
 * Change passcode: every wallet is re-encrypted with the new passcode and
 * verified before the new hash is written (changePasscode). On any failure
 * nothing changes and the old passcode stays.
 */
export function PasscodeUpdatePage() {
  const { _passcodeHash, _onPasscodeSuccess } = useAuth()
  const biometry = useBiometry()
  const { isBiometryEnabled, updateSettings } = useAppSettingsStore(s => ({
    isBiometryEnabled: s.isBiometryEnabled,
    updateSettings: s.updateSettings,
  }))
  // Once: the setup view may report the same passcode again on a re-render.
  const started = useRef(false)

  const onChanged = async (next: string | null, current: string) => {
    if (!next || started.current)
      return
    started.current = true
    try {
      await changePasscode(current, next)
    }
    catch (error) {
      // Nothing changed: the old passcode stays.
      toastAddWalletError(error)
      navigate(ROUTES.HOME, { replace: true })
      return
    }
    // Biometry unlocks with the stored token: keep it the new passcode, or turn it off.
    if (isBiometryEnabled) {
      const saved = await biometry.updateToken(next)
      if (!saved) {
        updateSettings({ isBiometryEnabled: false })
        void biometry.updateToken(null)
      }
    }
    _onPasscodeSuccess(next)
  }

  return (
    <div className="flex-1 flex justify-center items-center">
      <PasscodeUpdate
        passcodeHash={_passcodeHash}
        onPasscodeSuccess={(next, current) => void onChanged(next, current)}
      />
    </div>
  )
}
