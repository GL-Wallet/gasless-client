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
        // TGUI 2.1 PinInput styles (hashed classes, pinned version): the flow's grey
        // background, empty dots/cells at >= 3:1, the keypad right under the cells.
        className={[
          '!bg-[var(--tgui--secondary_bg_color)] !justify-center gap-10 [&>header]:!flex-none [&_header>*:first-child]:text-center',
          '[&_.tgui-b9a1527d00258387]:!opacity-100 [&_.tgui-b9a1527d00258387]:!bg-transparent [&_.tgui-b9a1527d00258387]:!border-2 [&_.tgui-b9a1527d00258387]:!border-solid [&_.tgui-b9a1527d00258387]:!border-[var(--tgui--hint_color)]',
          '[&_.tgui-b9a1527d00258387.tgui-1d6fb1351888c5e0]:!bg-[var(--tgui--text_color)] [&_.tgui-b9a1527d00258387.tgui-1d6fb1351888c5e0]:!border-[var(--tgui--text_color)]',
          '[&_.tgui-bad1e0d3a612c110:not(.tgui-b9a1527d00258387)]:!border-[var(--tgui--hint_color)]',
        ].join(' ')}
        // The label renders inside a Headline; the reason goes under it as a smaller hint line.
        label={(
          <span className="flex flex-col items-center gap-1">
            <span>{title}</span>
            {subtitle && <span className="tabular text-subhead font-normal text-ds-text-secondary">{subtitle}</span>}
          </span>
        ) as unknown as string}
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
