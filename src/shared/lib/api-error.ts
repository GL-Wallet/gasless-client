import { isAxiosError } from 'axios'

/**
 * Normalised view of any error the app can show to a user.
 * The envelope (statusCode, code, message, operationId, outcome, retryable) is owned by
 * openspec/specs/money-transfers/spec.md -> "Every error uses one envelope".
 */
export interface AppErrorInfo {
  /** Short machine code, e.g. NETWORK, TIMEOUT, HTTP_400, or a backend `code`. */
  code: string
  /** Human-readable message from the backend, if it sent one. Not translated. */
  serverMessage?: string
  /** HTTP status, if the error came from an HTTP response. */
  status?: number
  /** Id the user can give to support: backend operationId / request id, or a local id. */
  operationId: string
  /** True when the request may have reached the server and had an effect (timeout, 5xx, lost connection). */
  outcomeUnknown: boolean
  /**
   * The backend's own verdict (spec 009 §3): NOT_SENT (nothing went out, fix
   * and retry), UNKNOWN (may be on chain: never re-sign, poll the status),
   * FAILED (reached the chain and failed; nothing moved). Absent on old
   * backends and on client-side errors.
   */
  outcome?: BackendOutcome
  /** The same request may be repeated unchanged. */
  retryable?: boolean
  /** The envelope's `details` (txids, requiredFee, minAmount...). Never shown raw. */
  details?: Record<string, unknown>
  /** 429: seconds to wait (Retry-After header or details). */
  retryAfterSeconds?: number
}

export type BackendOutcome = 'NOT_SENT' | 'UNKNOWN' | 'FAILED'
const OUTCOMES: readonly string[] = ['NOT_SENT', 'UNKNOWN', 'FAILED']

/**
 * A 2xx answer that is not a success: 202 `{status:'PENDING', code:'OUTCOME_UNKNOWN'}`
 * from POST /transfer (spec 009 §3). Carried as an error so every caller maps
 * it to "being confirmed", never to "failed".
 */
export class OutcomePendingError extends Error {
  readonly code = 'OUTCOME_UNKNOWN'
  constructor(readonly operationId?: string, readonly txid?: string) {
    super('The transfer is being confirmed (202 PENDING)')
    this.name = 'OutcomePendingError'
  }
}

/**
 * A client-side refusal that speaks the backend's language (code, outcome,
 * details), so it gets the same user message. E.g. the fee quote rose while
 * the passcode screen was open: FEE_TOO_LOW, NOT_SENT, {requiredFee}.
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly outcome: BackendOutcome = 'NOT_SENT',
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

/** Seconds from a Retry-After header (seconds or an HTTP date), else undefined. */
function parseRetryAfter(value: unknown, now = Date.now()): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number')
    return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0)
    return Math.ceil(seconds)
  const date = Date.parse(String(value))
  return Number.isFinite(date) ? Math.max(0, Math.ceil((date - now) / 1000)) : undefined
}

function localId(): string {
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function pickMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object')
    return typeof data === 'string' && data.length < 300 && !data.startsWith('<') ? data : undefined
  const message = (data as Record<string, unknown>).message
  if (Array.isArray(message))
    return message.filter(m => typeof m === 'string').join('; ') || undefined
  return typeof message === 'string' ? message : undefined
}

export function getErrorInfo(error: unknown): AppErrorInfo {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    const status = error.response?.status
    const headerId = error.response?.headers?.['x-request-id'] ?? error.response?.headers?.['x-operation-id']
    const operationId = (typeof data?.operationId === 'string' && data.operationId)
      || (typeof headerId === 'string' && headerId)
      || localId()

    if (!error.response) {
      const timeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      return { code: timeout ? 'TIMEOUT' : 'NETWORK', operationId, outcomeUnknown: true }
    }
    const backendCode = typeof data?.code === 'string' ? data.code : undefined
    const outcome = typeof data?.outcome === 'string' && OUTCOMES.includes(data.outcome)
      ? data.outcome as BackendOutcome
      : undefined
    const details = data?.details && typeof data.details === 'object' && !Array.isArray(data.details)
      ? data.details as Record<string, unknown>
      : undefined
    const retryAfterSeconds = status === 429
      ? parseRetryAfter(error.response.headers?.['retry-after']) ?? parseRetryAfter(details?.retryAfterSeconds)
      : undefined
    return {
      code: backendCode ?? `HTTP_${status}`,
      serverMessage: pickMessage(data),
      status,
      operationId,
      // The backend's verdict wins; without one (old backend), 5xx may have had an effect.
      outcomeUnknown: outcome ? outcome === 'UNKNOWN' : status !== undefined && status >= 500,
      ...(outcome && { outcome }),
      ...(typeof data?.retryable === 'boolean' && { retryable: data.retryable }),
      ...(details && { details }),
      ...(retryAfterSeconds !== undefined && { retryAfterSeconds }),
    }
  }
  if (error instanceof AppError) {
    return {
      code: error.code,
      operationId: localId(),
      outcomeUnknown: error.outcome === 'UNKNOWN',
      outcome: error.outcome,
      ...(error.details && { details: error.details }),
    }
  }
  if (error instanceof OutcomePendingError) {
    return {
      code: error.code,
      operationId: error.operationId || localId(),
      outcomeUnknown: true,
      outcome: 'UNKNOWN',
      ...(error.txid && { details: { usdtTxid: error.txid } }),
    }
  }
  // Signing errors (spec 007): the wallet refused, altered the tx, timed out...
  // Raised before anything is sent, so the outcome is known.
  const walletCode = (error as { code?: unknown } | null)?.code
  if (error instanceof Error && typeof walletCode === 'string' && walletCode.startsWith('WALLET_')) {
    return { code: walletCode, serverMessage: error.message.slice(0, 300), operationId: localId(), outcomeUnknown: false }
  }
  if (error instanceof Error) {
    return { code: 'CLIENT', serverMessage: error.message.slice(0, 300), operationId: localId(), outcomeUnknown: false }
  }
  return { code: 'UNKNOWN', operationId: localId(), outcomeUnknown: false }
}

/** A string field of `details` (txids, statusUrl), or undefined. */
export function detailString(info: AppErrorInfo | undefined, key: string): string | undefined {
  const value = info?.details?.[key]
  return typeof value === 'string' && value ? value : undefined
}

/** A numeric field of `details` (requiredFee, minAmount, maxTrx), or undefined. */
export function detailNumber(info: AppErrorInfo | undefined, key: string): number | undefined {
  const value = info?.details?.[key]
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}
