import type { AppErrorInfo } from '@/shared/lib/api-error'
import { navigate } from 'wouter/use-browser-location'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { queryClient } from '@/shared/lib/react-query'
import { urlJoin } from '@/shared/utils/urlJoin'

/**
 * What the user should be told after a transfer or exchange.
 * - submitted: we have a txid for the result.
 * - failed: we know nothing was sent (refused before broadcast).
 * - unknown: the request may have reached the network (timeout, lost
 *   connection, 5xx, 409, empty server answer). Never shown as "Failed":
 *   the user must check history before trying again.
 * See openspec/specs/send-flow/spec.md.
 */
export type OutcomeStatus = 'submitted' | 'failed' | 'unknown'
export type OutcomeKind = 'transfer' | 'exchange'

export interface TransactionOutcome {
  kind: OutcomeKind
  status: OutcomeStatus
  token?: string
  /** Result txid (submitted) or the txid of a signed tx that may be on-chain (unknown). */
  txid?: string
  error?: AppErrorInfo
}

// The result page reads the last outcome for error details (id, code). Query
// params carry status/kind/token so a reload still shows the right state.
let lastOutcome: TransactionOutcome | undefined

export function getLastOutcome(): TransactionOutcome | undefined {
  return lastOutcome
}

const TRANSFER_EVENTS = {
  submitted: 'transfer_succeeded',
  failed: 'transfer_failed',
  unknown: 'transfer_outcome_unknown',
} as const

function trackOutcome(outcome: TransactionOutcome) {
  const code = outcome.error?.code
  if (outcome.kind === 'transfer') {
    track(TRANSFER_EVENTS[outcome.status], { token: outcome.token, code })
    return
  }
  if (outcome.status === 'submitted')
    track('exchange_succeeded')
  else
    track('exchange_failed', { code, outcome_unknown: outcome.status === 'unknown' })
}

export function getOutcomeRoute(outcome: TransactionOutcome): string {
  const params = new URLSearchParams({ status: outcome.status, kind: outcome.kind })
  if (outcome.token)
    params.set('token', outcome.token)
  return `${urlJoin(ROUTES.TRANSACTION_RESULT, outcome.txid ?? 'no-txid')}?${params.toString()}`
}

/**
 * A transfer or an exchange changes what Home and Activity show. The global query
 * default (`staleTime: QUERY_STALE_MS`) means a fresh-looking history is not
 * re-read on mount, so the screens the user returns to are told explicitly here
 * instead of waiting up to 15 s (and the slowest poll) for the row to appear.
 * A `failed` outcome never reached the network, so nothing changed.
 */
function invalidateAfter(outcome: TransactionOutcome) {
  // `failed` normally means nothing was broadcast, so nothing changed. A failure
  // that still carries a txid is the exception (a signed tx that may be on-chain:
  // spec 009 never calls that "unknown" but the history must still be re-read).
  if (outcome.status === 'failed' && !outcome.txid)
    return
  // Prefix match: the recent rows, the paged list, every wallet and token.
  void queryClient.invalidateQueries({ queryKey: ['history'] })
  void queryClient.invalidateQueries({ queryKey: ['recent-recipients-history'] })
}

/** Records, tracks and shows the outcome on the result page. */
export function reportOutcome(outcome: TransactionOutcome) {
  lastOutcome = outcome
  trackOutcome(outcome)
  invalidateAfter(outcome)
  navigate(getOutcomeRoute(outcome))
}

/**
 * An "unknown" result that the relay status settled (spec 009 §3): replaces
 * the result page in history, so Back does not return to the unknown state.
 */
export function resolveOutcome(outcome: TransactionOutcome) {
  lastOutcome = outcome
  trackOutcome(outcome)
  invalidateAfter(outcome)
  navigate(getOutcomeRoute(outcome), { replace: true })
}
