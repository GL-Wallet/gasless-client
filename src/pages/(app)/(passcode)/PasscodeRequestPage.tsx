import { useState } from 'react'
import { useAppSettingsStore } from '@/entities/app-settings'
import { PasscodeRequired, useAuth } from '@/kernel/auth'
import { getPasscodePrompt } from '@/shared/lib/passcode-reason'

export function PasscodeRequestPage() {
  const isBiometryEnabled = useAppSettingsStore(
    store => store.isBiometryEnabled,
  )
  const { _passcodeHash, _onPasscodeSuccess } = useAuth()
  // What this passcode confirms, e.g. "Send 25.5 USDT to Alice" (Send sets
  // it) or "Confirm sign out" with a destructive line (sign-out sets it).
  const [prompt] = useState(getPasscodePrompt)

  return (
    <div className="flex flex-1 flex-col items-center">
      <PasscodeRequired
        title={prompt.title}
        subtitle={prompt.text}
        subtitleDestructive={prompt.destructive}
        isBiometryEnabled={isBiometryEnabled}
        passcodeHash={_passcodeHash}
        onPasscodeSuccess={_onPasscodeSuccess}
      />
    </div>
  )
}
