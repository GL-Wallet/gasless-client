import { useAppSettingsStore } from '@/entities/app-settings'
import { useAuthStore } from '@/kernel/auth/model/store'
import { useBiometry } from '@/shared/hooks/useBiometry'

export function useSettingsItems() {
  const { isEnabled, isAvailable: isBiometryAvailable, requestAccess, updateToken } = useBiometry()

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
    // unsaved token would leave Face ID asking and then not unlocking.
    if (checked && !passcode)
      return
    const saved = await updateToken(checked ? passcode : null)
    if (checked && saved !== true)
      return

    updateSettings({ isBiometryEnabled: checked })
  }

  return {
    isBiometryAvailable,
    isBiometryEnabled,
    handleSwitchBiometry,
  }
}
