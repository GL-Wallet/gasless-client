import { useAppSettingsStore } from '@/entities/app-settings'
import { replaceBiometryToken } from '@/features/wallet-setup/model/healBiometry'
import { useAuthStore } from '@/kernel/auth/model/store'
import { useBiometry } from '@/shared/hooks/useBiometry'
import i18n from '@/shared/lib/i18n'
import toast from 'react-hot-toast'

export function useSettingsItems() {
  const { isEnabled, isAvailable: isBiometryAvailable, requestAccess } = useBiometry()

  const { isBiometryEnabled, updateSettings } = useAppSettingsStore(
    store => ({
      isBiometryEnabled: store.isBiometryEnabled,
      updateSettings: store.updateSettings,
    }),
  )

  const { passcode } = useAuthStore()

  const handleSwitchBiometry = async (checked: boolean) => {
    if (!isEnabled)
      await requestAccess()

    // On only with a saved token that is the session passcode: an empty or
    // unsaved token would leave Face ID asking and then not unlocking. A token
    // already on the device may be an older passcode: replaceBiometryToken
    // keeps it while a phrase still needs it.
    if (!passcode) {
      if (!checked)
        updateSettings({ isBiometryEnabled: false })
      return
    }
    const replaced = await replaceBiometryToken(passcode, checked ? passcode : null)
    // Off: the switch turns off even if the token stays (it unlocks nothing
    // without its hash matching, and Face ID is no longer offered).
    if (checked && !replaced) {
      toast.error(i18n.t('auth.biometry.turnOnFailed', 'Couldn’t turn on biometrics. Nothing was changed. Try again.'))
      return
    }

    updateSettings({ isBiometryEnabled: checked })
  }

  return {
    isBiometryAvailable,
    isBiometryEnabled,
    handleSwitchBiometry,
  }
}
