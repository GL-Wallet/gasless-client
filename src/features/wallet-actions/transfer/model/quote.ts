import type { TransferInfoResponse } from '@/kernel/api'
import { numberToUnits } from './amount'

/**
 * The signed fee quote from /transfer/info (spec 009 §3) lives 10 minutes.
 * A transfer is only started on a quote with at least this much time left, so
 * it cannot expire between the signature and the relay POST.
 */
export const QUOTE_MARGIN_MS = 45_000
/** Never poll the quote faster than this. */
const MIN_REFRESH_MS = 5_000

/** Milliseconds the quote stays valid; Infinity without an expiry (old backend). */
export function quoteMsLeft(info: Pick<TransferInfoResponse, 'quoteExpiresAt'> | undefined, now = Date.now()): number {
  if (!info?.quoteExpiresAt)
    return Number.POSITIVE_INFINITY
  const at = Date.parse(info.quoteExpiresAt)
  return Number.isFinite(at) ? at - now : 0
}

export function isQuoteFresh(info: Pick<TransferInfoResponse, 'quoteExpiresAt'> | undefined, now = Date.now()): boolean {
  return quoteMsLeft(info, now) > QUOTE_MARGIN_MS
}

/** React Query refetchInterval: a new quote shortly before this one runs out. */
export function quoteRefreshInterval(info: Pick<TransferInfoResponse, 'quoteExpiresAt'> | undefined, now = Date.now()): number | false {
  const left = quoteMsLeft(info, now)
  if (!Number.isFinite(left))
    return false
  return Math.max(MIN_REFRESH_MS, left - QUOTE_MARGIN_MS)
}

/**
 * The live relay fee is above the one the user confirmed, so it must not be
 * signed. The standard-fee retry (optimization false) sends directly and pays
 * no relay fee: never "rose" there.
 */
export function relayFeeRose(liveFee: number, confirmedFee: number | undefined, optimization: boolean | undefined): boolean {
  if (optimization === false || confirmedFee === undefined || !Number.isFinite(confirmedFee))
    return false
  return numberToUnits(liveFee) > numberToUnits(confirmedFee)
}
