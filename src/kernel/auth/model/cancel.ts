import type { AuthParams, AuthPromiseCallback } from './types'
import { AuthCancelledError } from './errors'

interface Ref<T> { current: T }

/** The pending authenticate() as AuthProvider keeps it (its refs). */
export interface PendingAuth {
  resolve: Ref<AuthPromiseCallback | undefined>
  reject: Ref<((error: Error) => void) | undefined>
  config: Ref<AuthParams>
  /** The URL of the screen that asked (path + search). */
  returnUrl: Ref<string>
  /** A success is being saved: Back must not cancel it half-way. */
  settling: Ref<boolean>
}

/** The screens whose Back cancels a pending authenticate(). /passcode-startup (the app lock) is not one. */
export const CANCELLABLE_PASSCODE_PATHS: readonly string[] = ['/passcode-setup', '/passcode-request']

/**
 * Back on the passcode setup / request screen. Writes NOTHING: the hash is
 * only written by a completed setup, a wallet only after authenticate()
 * resolved. Clears the pending request, runs the caller's onCancel (it may
 * change where "/" leads), returns to the screen that asked, then rejects
 * with AuthCancelledError. Returns false when there is nothing to cancel here
 * (Back then goes on as usual); true when Back was handled.
 */
export function cancelPendingAuth(
  pending: PendingAuth,
  pathname: string,
  go: (to: string) => void,
  home = '/',
): boolean {
  if (!CANCELLABLE_PASSCODE_PATHS.includes(pathname))
    return false
  // Saving the passcode (or resolving): swallow Back, never cancel half-way.
  if (pending.settling.current)
    return true
  const reject = pending.reject.current
  if (!pending.resolve.current || !reject)
    return false
  const { onCancel } = pending.config.current
  pending.resolve.current = undefined
  pending.reject.current = undefined
  pending.config.current = {}
  const back = pending.returnUrl.current
  const to = back && !back.startsWith('/passcode-') ? back : home
  try {
    onCancel?.()
  }
  catch (error) {
    console.error('Passcode cancel handler failed:', error)
  }
  go(to)
  reject(new AuthCancelledError())
  return true
}
