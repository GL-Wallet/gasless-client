import type { BuyConfigState } from './config'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef } from 'react'
import { LINKS } from '@/shared/config/links'
import { retryReads } from '@/shared/lib/net/retry'
import { buyApi } from './api'
import { classifyConfigError, toAvailable, unusableReason } from './config'

/** The config does not change often: refetch at most every 5 minutes. */
const CONFIG_STALE_MS = 5 * 60_000

/**
 * Is a fiat on-ramp configured? The answer is always one of the honest states:
 * `unavailable` only when the provider is genuinely off, `offline` when the
 * answer never arrived (a lost connection must not read as "your region is
 * unsupported"), and `error` for an unexpected 5xx. A read that loses the
 * connection is retried once automatically (`retryReads(1)`), so a blip
 * usually settles on `available` before the screen says anything.
 */
export function useBuyConfig(): BuyConfigState {
  const query = useQuery({
    queryKey: ['buy', 'config'],
    queryFn: () => buyApi.getConfig(),
    staleTime: CONFIG_STALE_MS,
    retry: retryReads(1),
    // `always`, never the default `'online'`: an offline mount with `'online'`
    // yields `{ status: 'pending', fetchStatus: 'paused', isLoading: false,
    // isError: false }`, which reads as "no provider configured" and shows the
    // region fallback copy. Running the fetch offline fails with no response,
    // which `classifyConfigError` maps to `offline` — the retryable card.
    networkMode: 'always',
  })
  const { refetch } = query
  const retry = useCallback(() => void refetch(), [refetch])

  const data = query.data
  const available = toAvailable(data)
  // An `available: true` answer we had to downgrade is a server contradiction:
  // report it once per answer (never per render), so it is not swallowed.
  const reported = useRef<unknown>(undefined)
  useEffect(() => {
    if (!data || available || data.available !== true || reported.current === data)
      return
    reported.current = data
    console.warn('[buy] unusable buy config', unusableReason(data))
  }, [data, available])

  if (query.isLoading)
    return { state: 'loading' }
  if (available)
    return available
  if (!query.isError)
    return { state: 'unavailable', retry }
  const verdict = classifyConfigError(query.error)
  if (verdict === 'offline')
    return { state: 'offline', retry }
  return verdict === 'error' ? { state: 'error', retry } : { state: 'unavailable', retry }
}

/**
 * The "where to buy" page from the build env (`VITE_BUY_URL`): what the app
 * showed before the provider existed. This function is the single owner of the
 * `LINKS.buy` precedence *inside this slice* — no other module here reads the
 * link, so the buy fallback has one definition and `LINKS.buy` itself stays as
 * it is. The caller uses it when the config is `unavailable` / `offline` /
 * `error` (older backend, no provider, offline), so the entry keeps working;
 * undefined when the build sets no link.
 */
export function fallbackBuyUrl(): string | undefined {
  return LINKS.buy
}
