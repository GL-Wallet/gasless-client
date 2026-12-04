/**
 * The user left a passcode screen with Back: the pending authenticate() rejects
 * with this. Nothing was stored. Callers stop quietly (no toast, no outcome).
 */
export class AuthCancelledError extends Error {
  constructor() {
    super('Passcode cancelled')
    this.name = 'AuthCancelledError'
  }
}

export function isAuthCancelled(error: unknown): error is AuthCancelledError {
  return error instanceof AuthCancelledError
    || (typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AuthCancelledError')
}

/** For authenticate() calls nobody awaits: swallow a cancel, rethrow anything else. */
export function ignoreAuthCancel(error: unknown): void {
  if (!isAuthCancelled(error))
    throw error
}
