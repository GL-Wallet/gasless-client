import { isAxiosError } from 'axios'

export const MAX_QUERY_RETRIES = 2
const BASE_DELAY_MS = 800
const MAX_DELAY_MS = 10_000

function statusOf(error: unknown): number | undefined {
  if (isAxiosError(error))
    return error.response?.status
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === 'number' ? status : undefined
}

/** Seconds from a Retry-After header (seconds or an HTTP date), if any. */
export function retryAfterMs(error: unknown, now = Date.now()): number | undefined {
  if (!isAxiosError(error))
    return undefined
  const raw = error.response?.headers?.['retry-after'] as unknown
  if (typeof raw !== 'string' && typeof raw !== 'number')
    return undefined
  const seconds = Number(raw)
  if (Number.isFinite(seconds))
    return Math.max(0, seconds * 1000)
  const date = Date.parse(String(raw))
  return Number.isFinite(date) ? Math.max(0, date - now) : undefined
}

/**
 * Queries are reads (GET, idempotent): retry a lost connection, a timeout or a
 * 5xx; never a 4xx (the answer will not change), except 408 and 429.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES)
    return false
  const status = statusOf(error)
  if (status === undefined)
    return true
  if (status === 408 || status === 429)
    return (retryAfterMs(error) ?? 0) <= MAX_DELAY_MS
  return status >= 500
}

/** Exponential backoff with jitter; a Retry-After header wins. */
export function queryRetryDelay(attempt: number, error: unknown): number {
  const after = retryAfterMs(error)
  if (after !== undefined)
    return Math.min(after, MAX_DELAY_MS)
  const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** attempt)
  return Math.round(exp / 2 + Math.random() * exp / 2)
}

/** `retry` for a read that wants fewer attempts than the default: same rules, `max` retries. */
export function retryReads(max: number) {
  return (failureCount: number, error: unknown) => failureCount < max && shouldRetryQuery(failureCount, error)
}
