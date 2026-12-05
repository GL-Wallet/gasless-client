import type { BuyConfig } from './api'
import { isAxiosError } from 'axios'
import { isNetworkFailure } from '@/shared/lib/net/connectivity'
import { finiteOrUndefined, isPayableAmount, normaliseFiat } from './helpers'

/**
 * A provider that is ready: `startPurchase` may ask it for a checkout page.
 *
 * The limits are REQUIRED: when the server reports `available: true` it always
 * sends both (`buy.service.ts` `getConfig`), and a purchase without bounds
 * would quote an amount the provider then refuses. A config with a missing or
 * inverted pair is not usable at all (see `toAvailable`).
 */
export interface BuyAvailable {
  state: 'available'
  /** The provider name (`guardarian`); the UI does not depend on it. */
  provider: string
  /** Fiat codes it takes, upper case and non-empty. */
  fiats: string[]
  /** Lowest amount the provider sells, in fiat (inclusive). */
  minFiat: number
  /** Highest amount the provider sells, in fiat (inclusive). */
  maxFiat: number
}

/**
 * The states of `GET /buy/config`. Every failure state carries a `retry`, so
 * the screen can always offer the same action; only `loading` means "wait".
 *
 * - `unavailable`: the provider is genuinely off — a 200 with
 *   `available: false`, an older backend without the endpoint (404), no access
 *   (401/403), or a server that reports the on-ramp disabled (503/501);
 * - `offline`: the answer never arrived — no response, a timeout, a network
 *   failure, or a rate limit (429);
 * - `error`: an unexpected 5xx.
 */
export type BuyConfigState
  = | { state: 'loading' }
    | BuyAvailable
    | { state: 'unavailable', retry: () => void }
    | { state: 'offline', retry: () => void }
    | { state: 'error', retry: () => void }

/**
 * The config settled: it is no longer loading, so the screen can stop showing
 * a skeleton and render (or offer to retry) one of the answers.
 */
export function isTerminalConfig(state: BuyConfigState): state is Exclude<BuyConfigState, { state: 'loading' }> {
  return state.state !== 'loading'
}

/**
 * Which failure the config answer is, i.e. which honest thing to tell the user:
 * - `offline`: no answer at all (a lost connection, a timeout, an abort), a
 *   network failure, or 429 — the screen retries, it does not claim the region
 *   is unsupported;
 * - `unavailable`: the server answered "no on-ramp here" — a 4xx (an older
 *   backend without `/buy/config` answers 404) or a 503/501;
 * - `error`: an unexpected server 5xx.
 */
export function classifyConfigError(error: unknown): 'unavailable' | 'offline' | 'error' {
  if (isNetworkFailure(error))
    return 'offline'
  if (!isAxiosError(error))
    return 'error'
  // No answer at all: offline, timeout, aborted.
  if (!error.response)
    return 'offline'
  const status = error.response.status
  // 408 (request timeout) and 429 (rate limited) are "ask again", not "no on-ramp".
  if (status === 408 || status === 429)
    return 'offline'
  if (status >= 500 && status !== 503 && status !== 501)
    return 'error'
  return 'unavailable'
}

/**
 * Why an `available: true` answer cannot be used, or null when it can. Pure,
 * so the caller can log the fact once instead of silently downgrading the
 * screen to the fallback (see `useBuyConfig`).
 *
 * `inverted-limits` covers the whole "the limit pair is not a usable range"
 * case: a pair the server dropped (it always sends both when available) and a
 * pair with `min > max` are the same defect from the form's point of view.
 */
export function unusableReason(config: BuyConfig): 'no-provider' | 'no-fiats' | 'inverted-limits' | null {
  if (!config.available || !config.provider)
    return 'no-provider'
  const fiats = (config.fiats ?? []).map(normaliseFiat).filter(code => code !== '')
  if (fiats.length === 0)
    return 'no-fiats'
  const min = finiteOrUndefined(config.minFiat)
  const max = finiteOrUndefined(config.maxFiat)
  if (min === undefined || max === undefined || min > max)
    return 'inverted-limits'
  return null
}

/**
 * The server's answer as an `available` state, or undefined when there is no
 * usable provider: not configured, no fiat the form could offer, or limits that
 * are missing / inverted (either would dead-end or mis-quote the screen, so the
 * caller falls back instead).
 */
export function toAvailable(config: BuyConfig | undefined): BuyAvailable | undefined {
  if (!config?.available || !config.provider)
    return undefined
  const fiats = Array.from(new Set((config.fiats ?? []).map(normaliseFiat).filter(code => code !== '')))
  if (fiats.length === 0)
    return undefined
  const minFiat = finiteOrUndefined(config.minFiat)
  const maxFiat = finiteOrUndefined(config.maxFiat)
  if (minFiat === undefined || maxFiat === undefined || minFiat > maxFiat)
    return undefined
  return { state: 'available', provider: config.provider, fiats, minFiat, maxFiat }
}

/** The one payability rule for a purchase of `amount` in fiat with `config`. */
export function canPay(amount: number, config: BuyAvailable): boolean {
  return isPayableAmount(amount, config.minFiat, config.maxFiat)
}
