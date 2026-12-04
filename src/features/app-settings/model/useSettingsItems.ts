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

    await updateToken(checked ? passcode : null)

    updateSettings({ isBiometryEnabled: checked })
  }

  return {
    isBiometryAvailable,
    isBiometryEnabled,
    handleSwitchBiometry,
  }
}
