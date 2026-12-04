import type { KeypadKey } from '@/shared/ui/keypad'
import type { SetStateAction } from 'react'
import type { Passcode } from '../model/types'
import { Keypad, PinDots } from '@/shared/ui/keypad'
import { Fingerprint } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PASSCODE_LENGTH } from '../constants'

interface Props {
  passcode?: Passcode
  isBiometryEnabled?: boolean
  setPasscode: (passcode: SetStateAction<Passcode>) => void
  handleBiometry?: () => void
}

/**
 * Passcode entry for unlock and approval (startup, request, update). The one
 * passcode UI of the app: the shared PIN keypad and dots, the same ones the
 * onboarding passcode setup uses.
 */
export function PasscodePad({
  passcode,
  isBiometryEnabled,
  setPasscode,
  handleBiometry,
}: Props) {
  const { t } = useTranslation()
  const [enteredDigits, setEnteredDigits] = useState<number[]>([])

  const handleNumberClick = (n: number) => {
    if (enteredDigits.length < PASSCODE_LENGTH) {
      setEnteredDigits(prev => [...prev, n])

      if (enteredDigits.length === PASSCODE_LENGTH - 1) {
        setPasscode([...enteredDigits, n].join(''))
      }
      return true
    }
    return false
  }

  const handleDeleteClick = useCallback(() => {
    setEnteredDigits(prev => prev.slice(0, -1))
  }, [])

  useEffect(() => {
    if (passcode) {
      setEnteredDigits(Array.from(passcode, Number))
    }
    else if (passcode === null) {
      setEnteredDigits([])
    }
  }, [passcode])

  const onKey = (key: KeypadKey) => {
    if (key === 'backspace') {
      handleDeleteClick()
      return
    }
    if (key === 'decimal')
      return false
    return handleNumberClick(Number(key))
  }

  return (
    <div className="flex w-full flex-col items-center space-y-10">
      <PinDots length={PASSCODE_LENGTH} filled={enteredDigits.length} />
      <Keypad
        variant="pin"
        letters
        decimal={null}
        captureKeyboard
        onKey={onKey}
        backspaceLabel={t('passcode.pad.delete', 'Delete digit')}
        extraKey={isBiometryEnabled && handleBiometry
          ? { label: t('passcode.pad.biometry', 'Use biometrics'), icon: <Fingerprint />, onPress: handleBiometry }
          : undefined}
      />
    </div>
  )
}
