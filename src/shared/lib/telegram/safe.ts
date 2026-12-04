/**
 * Runs an SDK call that may be unsupported by the current client version or
 * not available outside Telegram. Failures are logged in dev and swallowed:
 * a missing native feature must never break a screen.
 */
export function safe<T>(label: string, fn: () => T): T | undefined {
  try {
    return fn()
  }
  catch (error) {
    if (import.meta.env.DEV)
      // eslint-disable-next-line no-console
      console.debug(`[telegram] ${label} skipped:`, error)
    return undefined
  }
}

/** Async variant of `safe`. */
export async function safeAsync<T>(label: string, fn: () => PromiseLike<T>): Promise<T | undefined> {
  try {
    return await fn()
  }
  catch (error) {
    if (import.meta.env.DEV)
      // eslint-disable-next-line no-console
      console.debug(`[telegram] ${label} failed:`, error)
    return undefined
  }
}
