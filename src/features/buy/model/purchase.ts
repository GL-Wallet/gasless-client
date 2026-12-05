import type { BuySessionRequest, BuySessionResult } from './api'
import type { BuyConfigState } from './config'
import { isAxiosError } from 'axios'
import { canPay } from './config'

/** Why a purchase did not start. The UI turns it into copy (never a raw error). */
export type BuyStartReason
  /** The provider refused the amount itself (stale bounds: 400 with a known code). */
  = | 'invalid-amount'
    | 'unsupported-fiat'
    /** The provider is not configured / switched off behind this build. */
    | 'unavailable'
    /** The provider refused the request (400/422 with no actionable code). */
    | 'rejected'
    /** A start for this address is already running: this tap did nothing. */
    | 'busy'
    /** Anything else: no answer, a timeout, an unexpected 5xx. */
    | 'failed'

/**
 * The outcome of a start attempt. `ok` carries the provider checkout URL,
 * which the CALLER opens (this layer never touches a window) — it contains the
 * provider api_key, so it is never logged either.
 */
export type BuyStartResult = { ok: true, url: string } | { ok: false, reason: BuyStartReason }

export interface BuyStartDeps {
  /** The `available` config; anything else means there is no provider to ask. */
  config: BuyConfigState
  /** The TRON address the bought USDT goes to. */
  address: string
  /** `buyApi.createSession`, injected so the flow is testable without HTTP. */
  createSession: (request: BuySessionRequest) => Promise<BuySessionResult>
}

// Module-scoped, keyed by address: survives the unmount/remount a navigation or
// the provider's own redirect forces, so two concurrent starts for one address
// can never both ask the server for a checkout session. Same approach as
// features/social/model/usePayRequest.ts.
const inFlight = new Set<string>()

/** True while a start for `address` is running on this device. */
export function isStartingPurchase(address: string): boolean {
  return inFlight.has(address.trim())
}

/** The `code` an error body carries (`{ code: 'AMOUNT_ABOVE_LIMIT' }`), if any. */
function errorCode(error: unknown): string | undefined {
  if (!isAxiosError(error))
    return undefined
  const body = error.response?.data as { code?: unknown } | undefined
  return typeof body?.code === 'string' ? body.code : undefined
}

/**
 * A 503 / 501 is "the provider is not configured", not a transient failure; a
 * 400 / 422 is the provider refusing this request. A stale-bounds refusal is
 * called out as `invalid-amount` when the body names it, so the screen can
 * refresh the limits instead of showing a generic failure.
 */
export function classifySessionError(error: unknown): BuyStartReason {
  const status = isAxiosError(error) ? error.response?.status : undefined
  if (status === 503 || status === 501)
    return 'unavailable'
  if (status === 400 || status === 422) {
    const code = errorCode(error)
    return code === 'AMOUNT_TOO_LOW' || code === 'AMOUNT_ABOVE_LIMIT' ? 'invalid-amount' : 'rejected'
  }
  return 'failed'
}

/**
 * Validates a purchase locally, then asks the server for a checkout URL.
 * Nothing is sent when the amount or the fiat is wrong, nothing is opened here
 * (the returned `url` belongs to the caller) and one address starts one
 * purchase at a time.
 */
export async function startPurchase(
  fiat: string,
  amount: number,
  { config, address, createSession }: BuyStartDeps,
): Promise<BuyStartResult> {
  if (config.state !== 'available')
    return { ok: false, reason: 'unavailable' }
  const code = fiat.trim().toUpperCase()
  if (!code || !config.fiats.includes(code))
    return { ok: false, reason: 'unsupported-fiat' }
  if (!canPay(amount, config))
    return { ok: false, reason: 'invalid-amount' }
  const to = address.trim()
  if (!to)
    return { ok: false, reason: 'failed' }
  // Synchronous check-and-set: two taps in one frame both reach here.
  if (inFlight.has(to))
    return { ok: false, reason: 'busy' }
  inFlight.add(to)
  try {
    const { url } = await createSession({ address: to, fiat: code, amount })
    // A 2xx without a URL is not a purchase: never hand the UI nothing to open.
    return url ? { ok: true, url } : { ok: false, reason: 'failed' }
  }
  catch (error) {
    return { ok: false, reason: classifySessionError(error) }
  }
  finally {
    inFlight.delete(to)
  }
}
