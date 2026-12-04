import { useAppSettingsStore } from '@/entities/app-settings'
import { PasscodeRequired, useAuth } from '@/kernel/auth'
import { getPasscodeReason } from '@/shared/lib/passcode-reason'
import { useState } from 'react'

export function PasscodeRequestPage() {
  const isBiometryEnabled = useAppSettingsStore(
    store => store.isBiometryEnabled,
  )
  const { _passcodeHash, _onPasscodeSuccess } = useAuth()
  // What this passcode confirms, e.g. "Send 25.5 USDT to Alice" (Send sets it).
  const [reason] = useState(getPasscodeReason)

  return (
    <div className="flex-1 flex flex-col justify-center items-center space-y-8">
      {reason && (
        <p className="tabular max-w-80 rounded-full bg-ds-fill px-4 py-2 text-center text-subhead font-medium text-ds-text">
          {reason}
        </p>
      )}
      <PasscodeRequired
        isBiometryEnabled={isBiometryEnabled}
        passcodeHash={_passcodeHash}
        onPasscodeSuccess={_onPasscodeSuccess}
      />
    </div>
  )
}
