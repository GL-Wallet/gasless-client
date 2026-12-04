import type { PinInputProps } from '@telegram-apps/telegram-ui'
import type { Passcode } from '../model/types'
import { useBiometry } from '@/shared/hooks/useBiometry'

import { useEffectOnce } from '@/shared/hooks/useEffectOnce'
import { hapticNotify } from '@/shared/lib/telegram'

import { isDesktop } from '@/shared/utils/isDesktop'
import { PinInput } from '@telegram-apps/telegram-ui'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PASSCODE_LENGTH } from '../constants'
import { getHashedPasscode } from '../utils/getHashedPasscode'
import { PasscodeInput } from './PasscodeInput'

interface Props {
  /** Optional line under the title, e.g. what this passcode confirms. */
  subtitle?: string
  isBiometryEnabled: boolean
  passcodeHash: Passcode
  onPasscodeSuccess: (newPasscode: string) => void
}

export function PasscodeRequired({
  subtitle,
  isBiometryEnabled,
  passcodeHash,
  onPasscodeSuccess,
}: Props) {
  const [enteredPasscode, setEnteredPasscode] = useState<Passcode>(null)

  const { authenticate } = useBiometry()

  const { t } = useTranslation()

  const requestBiometry = useCallback(() => {
    if (!isBiometryEnabled)
      return

    authenticate().then((passcode) => {
      if (passcode) {
        onPasscodeSuccess(passcode)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffectOnce(requestBiometry)

  useEffect(() => {
    if (!enteredPasscode || enteredPasscode.length !== PASSCODE_LENGTH)
      return

    if (getHashedPasscode(enteredPasscode) === passcodeHash) {
      onPasscodeSuccess(enteredPasscode)
    }
    else {
      hapticNotify('error')
      setEnteredPasscode(null)
    }
  }, [enteredPasscode, passcodeHash, onPasscodeSuccess])

  const title = useMemo(() => t('auth.required.title'), [t])

  const MemoizedPasscodeInput = React.memo(PasscodeInput)

  // Phones: TGUI PinInput (TGUI-FIRST), controlled, so a wrong code clears it.
  if (!isDesktop()) {
    return (
      <PinInput
        className="[&_header>*:first-child]:whitespace-pre-line [&_header>*:first-child]:text-center"
        label={subtitle ? `${title}\n${subtitle}` : title}
        pinCount={PASSCODE_LENGTH}
        value={enteredPasscode ? Array.from(enteredPasscode, Number) : []}
        onChange={(digits) => {
          setEnteredPasscode(digits.length ? digits.join('') : null)
        }}
        // BiometricType is not exported by TGUI; its FINGERPRINT value is 'fingerprint'.
        biometricType={isBiometryEnabled ? ('fingerprint' as PinInputProps['biometricType']) : undefined}
        onBiometricAuth={requestBiometry}
      />
    )
  }

  return (
    <div className="grow flex flex-col justify-center items-center space-y-8">
      <header className="flex w-full flex-col items-center gap-3 text-center">
        <h1 className="text-title2 text-ds-text">{title}</h1>
        {subtitle && <p className="tabular max-w-80 text-subhead text-ds-text-secondary">{subtitle}</p>}
      </header>

      <MemoizedPasscodeInput
        passcode={enteredPasscode}
        setPasscode={setEnteredPasscode}
        isBiometryEnabled={isBiometryEnabled}
        handleBiometry={requestBiometry}
      />
    </div>
  )
}
