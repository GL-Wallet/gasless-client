import { useAppSettingsStore } from '@/entities/app-settings'
import { healBiometryToken } from '@/features/wallet-setup'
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
    <div className="flex flex-1 flex-col items-center">
      <PasscodeRequired
        subtitle={reason}
        isBiometryEnabled={isBiometryEnabled}
        passcodeHash={_passcodeHash}
        onBiometryHeal={(stale, passcode) => void healBiometryToken(stale, passcode)}
        onPasscodeSuccess={_onPasscodeSuccess}
      />
    </div>
  )
}
