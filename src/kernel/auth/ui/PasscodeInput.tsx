import type { SetStateAction } from 'react'

import type { Passcode } from '../model/types'

import { PasscodePad } from './PasscodePad'

interface Props {
  passcode: Passcode
  isBiometryEnabled?: boolean
  setPasscode: (passcode: SetStateAction<Passcode>) => void
  handleBiometry?: () => void
}

/**
 * Passcode entry on every platform: the shared keypad. On desktop the
 * physical keyboard types into it too (digits, Backspace).
 */
export function PasscodeInput(props: Props) {
  return <PasscodePad {...props} />
}
