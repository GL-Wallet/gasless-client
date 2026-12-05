import type { OutcomeKind, TransactionOutcome } from './outcome'
import type { TransferStatusResponse } from '@/kernel/api'
import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { api } from '@/kernel/api'
import { AppError, getErrorInfo } from '@/shared/lib/api-error'
import { resolveOutcome } from './outcome'

/** First poll delay; each next one waits 1.5x longer, up to RELAY_POLL_MAX_MS. */
export const RELAY_POLL_MS = 2_000
export const RELAY_POLL_MAX_MS = 15_000
/** Then the page keeps saying "check history"; the reconciler may take longer. */
export const RELAY_POLL_FOR_MS = 2 * 60_000

/** Delay before the next status poll, or false once the polling window is over. */
export function relayPollDelay(polls: number, elapsedMs: number): number | false {
  if (elapsedMs >= RELAY_POLL_FOR_MS)
    return false
  const delay = Math.min(RELAY_POLL_MS * 1.5 ** Math.max(0, polls - 1), RELAY_POLL_MAX_MS)
  return Math.min(delay, RELAY_POLL_FOR_MS - elapsedMs)
}

/**
 * True once nothing is left of the polling window, i.e. the moment
 * `relayPollDelay` stops asking. The poll stopping is not a verdict, so the page
 * says the transfer is taking longer instead of falling silent (spec: "the
 * unknown result says when the status poll has given up").
 */
export function relayPollGivenUp(elapsedMs: number): boolean {
  return relayPollDelay(0, elapsedMs) === false
}

/**
 * What an "unknown" result becomes once GET /transfer/status/:txid knows, or
 * null while it is still open. Never invents a failure: FAILED and NOT_SENT
 * only when the backend says the state is final.
 */
export function relayStatusToOutcome(kind: OutcomeKind, token: string | undefined, status: TransferStatusResponse): TransactionOutcome | null {
  if (status.state === 'PENDING')
    return null
  if (status.state === 'NOT_SENT' && status.final) {
    // Expired without landing: safe to sign again.
    return { kind, status: 'failed', token, error: getErrorInfo(new AppError('TX_EXPIRED', 'Expired without landing (relay status NOT_SENT)', 'NOT_SENT')) }
  }
  if (status.state === 'FAILED' && status.final)
    return { kind, status: 'failed', token, error: getErrorInfo(new AppError('TX_REVERTED', 'Failed on chain (relay status FAILED)', 'FAILED')) }
  if (status.state !== 'SUCCESS')
    return null
  if (kind === 'transfer')
    return { kind, status: 'submitted', token, txid: status.txid }
  // Exchange: the USDT landed; done once the TRX payout is out.
  if (status.payout?.state === 'PAID' && status.payout.txid)
    return { kind, status: 'submitted', token: 'TRX', txid: status.payout.txid }
  return null
}

/** 404 = not this user's txid (or no Telegram user on the plain web): stop asking. */
function isFinalError(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined
  return status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429
}

/**
 * Follows an "unknown" outcome through the relay status and replaces the
 * result page once it is settled. `txid` undefined: does nothing.
 *
 * `gaveUp` says the polling window closed with the outcome still open, so the
 * page can add that the transfer is taking longer instead of returning nothing.
 */
export function useRelayResolution(txid: string | undefined, kind: OutcomeKind, token: string | undefined) {
  const [startedAt] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['relay-status', txid],
    queryFn: ({ signal }) => api.transferStatus(txid!, { signal }),
    enabled: !!txid,
    retry: (count, error) => !isFinalError(error) && count < 2,
    refetchInterval: (q) => {
      if (q.state.error && isFinalError(q.state.error))
        return false
      if (q.state.data && relayStatusToOutcome(kind, token, q.state.data))
        return false
      return relayPollDelay(q.state.dataUpdateCount, Date.now() - startedAt)
    },
  })
  const resolved = txid && query.data ? relayStatusToOutcome(kind, token, query.data) : null
  const settled = !!resolved
  // Same shape as useOnChainStatus: one timer to the end of the window, so the
  // page renders again once the poll has nothing left to ask. The flag returned
  // below is the truth; the timer only makes sure it gets drawn.
  const [windowOver, setWindowOver] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWindowOver(true), RELAY_POLL_FOR_MS - (Date.now() - startedAt))
    return () => clearTimeout(timer)
  }, [startedAt])
  useEffect(() => {
    if (resolved)
      resolveOutcome(resolved)
    // Once per settled state; the outcome object is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved?.status, resolved?.txid, resolved?.error?.code])
  return { gaveUp: !!txid && !settled && (windowOver || relayPollGivenUp(Date.now() - startedAt)) }
}
