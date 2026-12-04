/**
 * Backend error answers for mock mode (`?fail=<CODE>`), shaped like the real
 * envelope (gasless-server spec 009 §3-4): every money POST (/transfer,
 * /exchange, /batch) answers this code. `?fail=PENDING_202` is the 202
 * "being confirmed" success shape of POST /transfer.
 */
import type { BackendOutcome } from '@/shared/lib/api-error'

export interface MockError {
  status: number
  outcome: BackendOutcome
  retryable?: boolean
  details?: (txid: string) => Record<string, unknown>
  headers?: Record<string, string>
}

const quote = () => ({ quoteId: `q-${Math.random().toString(36).slice(2, 10)}`, quoteExpiresAt: new Date(Date.now() + 10 * 60_000).toISOString() })

export const MOCK_ERRORS: Record<string, MockError> = {
  TX_INVALID: { status: 400, outcome: 'NOT_SENT' },
  TX_EXPIRED: { status: 400, outcome: 'NOT_SENT' },
  TX_EXPIRES_SOON: { status: 400, outcome: 'NOT_SENT' },
  TX_REJECTED: { status: 400, outcome: 'NOT_SENT' },
  RELAY_REJECTED: { status: 400, outcome: 'NOT_SENT' },
  AMOUNT_INVALID: { status: 400, outcome: 'NOT_SENT' },
  AMOUNT_TOO_LOW: { status: 400, outcome: 'NOT_SENT', details: () => ({ minAmount: 5 }) },
  FEE_INVALID: { status: 400, outcome: 'NOT_SENT' },
  FEE_TOO_LOW: { status: 400, outcome: 'NOT_SENT', details: () => ({ requiredFee: 7.25, providedFee: 2.8, ...quote() }) },
  INSUFFICIENT_BALANCE: { status: 400, outcome: 'NOT_SENT' },
  BANK_EMPTY: { status: 400, outcome: 'NOT_SENT', details: () => ({ maxTrx: 120 }) },
  FEE_PAYER_MISMATCH: { status: 400, outcome: 'NOT_SENT' },
  ALREADY_BROADCAST: { status: 409, outcome: 'NOT_SENT', details: txid => ({ txid, chainResult: 'SUCCESS' }) },
  RATE_LIMITED: { status: 429, outcome: 'NOT_SENT', retryable: true, headers: { 'Retry-After': '42' } },
  DUPLICATE: { status: 400, outcome: 'NOT_SENT' },
  BATCH_IN_PROGRESS: { status: 400, outcome: 'NOT_SENT' },
  BATCH_CONFIRMING: { status: 400, outcome: 'NOT_SENT', details: () => ({ confirming: 1, recheckUrl: '/api/batch/x/recheck' }) },
  NOTHING_TO_RETRY: { status: 400, outcome: 'NOT_SENT' },
  VALIDATION_FAILED: { status: 400, outcome: 'NOT_SENT' },
  UNAUTHORIZED: { status: 403, outcome: 'NOT_SENT' },
  TX_REVERTED: { status: 400, outcome: 'FAILED' },
  IN_PROGRESS: { status: 409, outcome: 'UNKNOWN' },
  OUTCOME_UNKNOWN: { status: 409, outcome: 'UNKNOWN', details: txid => ({ usdtTxid: txid, statusUrl: `/api/transfer/status/${txid}` }) },
  EXCHANGE_PENDING: { status: 409, outcome: 'NOT_SENT', details: txid => ({ usdtTxid: txid }) },
  PAYOUT_UNKNOWN: { status: 409, outcome: 'UNKNOWN', details: txid => ({ usdtTxid: txid }) },
  FEE_UNAVAILABLE: { status: 503, outcome: 'NOT_SENT', retryable: true },
  SERVICE_UNAVAILABLE: { status: 503, outcome: 'NOT_SENT', retryable: true },
  INTERNAL: { status: 500, outcome: 'UNKNOWN' },
}
