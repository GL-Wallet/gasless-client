import type { TransferStatusResponse } from '@/kernel/api'
import type { OutcomeKind, TransactionOutcome } from './outcome'
import { api } from '@/kernel/api'
import { AppError, getErrorInfo } from '@/shared/lib/api-error'
import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { resolveOutcome } from './outcome'

/** Spec 009 §3: poll every 3-5 s while `final` is false. */
export const RELAY_POLL_MS = 4_000
/** Then the page keeps saying "check history"; the reconciler may take longer. */
export const RELAY_POLL_FOR_MS = 10 * 60_000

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
      return Date.now() - startedAt < RELAY_POLL_FOR_MS ? RELAY_POLL_MS : false
    },
  })
  const resolved = txid && query.data ? relayStatusToOutcome(kind, token, query.data) : null
  useEffect(() => {
    if (resolved)
      resolveOutcome(resolved)
    // Once per settled state; the outcome object is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved?.status, resolved?.txid, resolved?.error?.code])
}
