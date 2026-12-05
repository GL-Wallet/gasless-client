import type { BuyConfigState } from './config'
import type { BuyStartResult } from './purchase'
import { useMutation } from '@tanstack/react-query'
import { useCallback } from 'react'
import { buyApi } from './api'
import { startPurchase as runStartPurchase } from './purchase'
import { useBuyConfig } from './queries'

export interface UseBuyUsdtOptions {
  /** The TRON address the bought USDT is sent to. */
  address: string
}

/**
 * The two things the screen needs: the config answer (what to render) and one
 * way to start a purchase. The attempt's own state stays in the caller — a
 * second state machine here would only compete with the page's flags.
 */
export interface UseBuyUsdtResult {
  /** The config state; `available` means the provider is ready. */
  config: BuyConfigState
  /** Validates locally and asks for a checkout URL. Never opens anything. */
  startPurchase: (fiat: string, amount: number) => Promise<BuyStartResult>
  /** It never rejects: every outcome is a reason code the caller can show. */
  isStarting: boolean
  /** Forgets the last attempt (its result and any pending error). */
  reset: () => void
}

interface BuyAttempt {
  fiat: string
  amount: number
}

/**
 * Buy USDT with a card through the fiat on-ramp (Guardarian, via the server).
 * The data layer stops at the checkout URL: the UI opens it with
 * `openExternalLink` and falls back to `LINKS.buy` (see `fallbackBuyUrl`) when
 * the config is `unavailable`, so an older backend or no provider never
 * dead-ends the entry.
 */
export function useBuyUsdt({ address }: UseBuyUsdtOptions): UseBuyUsdtResult {
  const config = useBuyConfig()

  const mutation = useMutation({
    mutationFn: ({ fiat, amount }: BuyAttempt) =>
      runStartPurchase(fiat, amount, { config, address, createSession: buyApi.createSession }),
    // `always`, never the default `'online'`: a paused mutation keeps `isPending`
    // true with no error for as long as the client stays offline, which sticks
    // the CTA on "Opening…" forever (and a remount can then start a second
    // `createSession`). Running offline fails fast, and the failure resolves
    // through `startPurchase` as `{ ok: false, reason: 'failed' }`.
    networkMode: 'always',
  })

  const { mutateAsync, isPending, reset: resetMutation } = mutation
  const startPurchase = useCallback(
    async (fiat: string, amount: number): Promise<BuyStartResult> => {
      try {
        return await mutateAsync({ fiat, amount })
      }
      catch {
        // The attempt already turned provider failures into reason codes, so
        // this is a bug: the caller still gets a result to show, never a
        // rejected promise it has to remember to catch.
        return { ok: false, reason: 'failed' }
      }
    },
    [mutateAsync],
  )

  const reset = useCallback(() => resetMutation(), [resetMutation])

  return { config, startPurchase, isStarting: isPending, reset }
}
