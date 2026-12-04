import type { AppErrorInfo } from '@/shared/lib/api-error'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { urlJoin } from '@/shared/utils/urlJoin'
import { navigate } from 'wouter/use-browser-location'

/**
 * What the user should be told after a transfer or exchange.
 * - submitted: we have a txid for the result.
 * - failed: we know nothing was sent (refused before broadcast).
 * - unknown: the request may have reached the network (timeout, lost
 *   connection, 5xx, 409, empty server answer). Never shown as "Failed":
 *   the user must check history before trying again.
 * See docs/specs/002-sprint1-trust-and-first-success.md.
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

/** Records, tracks and shows the outcome on the result page. */
export function reportOutcome(outcome: TransactionOutcome) {
  lastOutcome = outcome
  trackOutcome(outcome)
  navigate(getOutcomeRoute(outcome))
}

/**
 * An "unknown" result that the relay status settled (spec 009 §3): replaces
 * the result page in history, so Back does not return to the unknown state.
 */
export function resolveOutcome(outcome: TransactionOutcome) {
  lastOutcome = outcome
  trackOutcome(outcome)
  navigate(getOutcomeRoute(outcome), { replace: true })
}
