import type { PasscodeReadState } from './store'
import type { AuthParams } from './types'

/**
 * There is ONE app passcode. Setup is offered only when storage says there is
 * none; any other "setup" request (e.g. adding a wallet) asks for the current
 * passcode instead. A second setup would encrypt the new wallet with a new
 * passcode and leave the earlier wallets under the old one.
 */
export function passcodeAction(read: PasscodeReadState, actionType: NonNullable<AuthParams['actionType']>): NonNullable<AuthParams['actionType']> {
  if (read === 'none')
    return 'setup'
  if (actionType === 'setup')
    return 'request'
  return actionType
}

/**
 * Only first-time setup stores a hash on success. Unlock / confirm screens
 * (and biometry) never write it: writing the hash of whatever was accepted
 * there could replace the hash the wallets are encrypted under. A passcode
 * change writes the hash itself, after re-encrypting every wallet.
 */
export function successWritesHash(pathname: string): boolean {
  return pathname === '/passcode-setup'
}
