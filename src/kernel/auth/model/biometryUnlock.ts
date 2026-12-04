import type { BiometryResult } from '@/shared/hooks/useBiometry'
import type { PasscodeReadState } from './store'
import { getHashedPasscode } from '../utils/getHashedPasscode'
import { useAuthStore } from './store'

/**
 * What the unlock screen does with a biometric result. Every outcome is
 * visible: unlock, or a line above the keypad.
 * - unlock: the token is the app passcode (its hash is the stored one).
 * - reenroll: recognised, but the token is missing or is not the app passcode
 *   (stale: set on another device, or before a passcode change). The next
 *   correct passcode entry saves it again.
 * - failed: cancelled or not recognised.
 * - unavailable: no biometry, access off, or the client did not answer.
 * - unverifiable: the stored hash could not be read (the screen shows Retry);
 *   the token is neither used nor judged stale.
 */
export type BiometryOutcome = 'unlock' | 'reenroll' | 'failed' | 'unavailable' | 'unverifiable'

export function biometryOutcome(result: BiometryResult, read: PasscodeReadState, hash: string | null): BiometryOutcome {
  if (result.kind === 'failed')
    return 'failed'
  if (result.kind === 'unavailable')
    return 'unavailable'
  if (read !== 'found' || !hash)
    return 'unverifiable'
  if (result.kind === 'token' && getHashedPasscode(result.token) === hash)
    return 'unlock'
  return 'reenroll'
}

/**
 * The stored-hash read once it ended. Face ID can answer before the first read
 * of the hash does (a slow CloudStorage on a cold start): the result waits for
 * it instead of being compared with "no hash" and dropped.
 */
export function waitForPasscodeRead(): Promise<{ read: PasscodeReadState, hash: string | null }> {
  const now = () => {
    const { passcodeRead, hashedPasscode } = useAuthStore.getState()
    return { read: passcodeRead, hash: hashedPasscode }
  }
  if (now().read !== 'pending')
    return Promise.resolve(now())
  return new Promise((resolve) => {
    const unsubscribe = useAuthStore.subscribe((state) => {
      if (state.passcodeRead === 'pending')
        return
      unsubscribe()
      resolve(now())
    })
  })
}
