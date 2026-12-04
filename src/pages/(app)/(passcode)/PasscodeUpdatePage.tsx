import { useAppSettingsStore } from '@/entities/app-settings'
import { VaultError } from '@/entities/wallet'
import { toastAddWalletError } from '@/features/wallet-setup/model/app-passcode'
import { changePasscode } from '@/features/wallet-setup/model/changePasscode'
import { PasscodeUpdate, useAuth } from '@/kernel/auth'
import { useBiometry } from '@/shared/hooks/useBiometry'
import { navigateBack } from '@/shared/lib/motion'
import { holdBackWhile } from '@/shared/lib/nav-stack'
import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

/**
 * Change passcode: every wallet is re-encrypted with the new passcode and
 * verified before the new hash is written (changePasscode). On any failure
 * nothing changes and the old passcode stays.
 */
export function PasscodeUpdatePage() {
  const { _passcodeHash, _onPasscodeSuccess } = useAuth()
  const { t } = useTranslation()
  const biometry = useBiometry()
  const { isBiometryEnabled, updateSettings } = useAppSettingsStore(s => ({
    isBiometryEnabled: s.isBiometryEnabled,
    updateSettings: s.updateSettings,
  }))
  // Once: the setup view may report the same passcode again on a re-render.
  const started = useRef(false)
  // Re-encrypting every wallet: Back waits until it ends (then the page leaves itself).
  const changing = useRef(false)
  useEffect(() => holdBackWhile(() => changing.current), [])

  const onChanged = async (next: string | null, current: string) => {
    if (!next || started.current)
      return
    started.current = true
    changing.current = true
    try {
      await changePasscode(current, next)
    }
    catch (error) {
      changing.current = false
      // Wrong current passcode: nothing written. Anything else: every wallet
      // still opens with one of the two passcodes (see changePasscode).
      if (error instanceof VaultError)
        toastAddWalletError(error)
      else
        toast.error(t('wallet.vault.changeFailed', 'Couldn’t change the passcode. Your wallets are safe. Try again.'))
      navigateBack()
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
    changing.current = false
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
