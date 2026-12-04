export class TimeoutError extends Error {
  constructor(message = 'Timed out') {
    super(message)
    this.name = 'TimeoutError'
  }
}

/** Rejects with `error` (a TimeoutError by default) if `promise` has not settled within `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number, error: () => Error = () => new TimeoutError()): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(error()), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (reason: unknown) => {
        clearTimeout(timer)
        reject(reason)
      },
    )
  })
}

/** GET text with a timeout. Never hangs: resolves or rejects within `ms`. */
export async function fetchTextWithTimeout(url: string, ms: number, fetchImpl: typeof fetch = fetch): Promise<{ status: number, data: string }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    const response = await fetchImpl(url, { signal: controller.signal })
    return { status: response.status, data: await response.text() }
  }
  catch (error) {
    if (controller.signal.aborted)
      throw new TimeoutError(`Timed out loading ${url}`)
    throw error
  }
  finally {
    clearTimeout(timer)
  }
}
