import type { TFunction } from 'i18next'
import type { AppErrorInfo } from './api-error'
import { detailNumber } from './api-error'

/**
 * What the user reads for a backend error code (spec 009 §4: en/ru/uk tables).
 * The client keys on `code` and `outcome`, never on the English `message`.
 * en defaults live here; ru/uk in public/locales under `errors.code.*`.
 */
export type ErrorAction =
  /** Nothing was sent: fixing and trying again is safe. */
  | 'retry'
  /** It may have happened (or is happening): look in history, do not resend. */
  | 'history'
  /** Nothing was sent, but trying again now will be refused: wait first. */
  | 'wait'
  /** Not something the user can fix here (session, not found). */
  | 'none'

interface CodeCopy {
  en: string
  action: ErrorAction
  /** en text when a placeholder value is missing from the envelope. */
  fallback?: string
}

export const ERROR_CODES: Record<string, CodeCopy> = {
  TX_INVALID: { en: 'The transaction is invalid. Sign it again.', action: 'retry' },
  TX_EXPIRED: { en: 'The transaction expired before it was sent. Nothing was charged; sign again.', action: 'retry' },
  TX_REJECTED: { en: 'The network refused the transaction. Nothing was sent.', action: 'retry' },
  RELAY_REJECTED: { en: 'The transaction was refused. Nothing was sent.', action: 'retry' },
  AMOUNT_INVALID: { en: 'Enter an amount greater than zero.', action: 'retry' },
  AMOUNT_TOO_LOW: { en: 'The amount is below the minimum of {{minAmount}}.', action: 'retry', fallback: 'The amount is below the minimum.' },
  FEE_INVALID: { en: 'The network fee transaction is invalid. Sign again.', action: 'retry' },
  FEE_TOO_LOW: { en: 'The fee changed to {{requiredFee}} TRX. Nothing was sent; confirm the new fee.', action: 'retry', fallback: 'The fee changed. Nothing was sent; confirm the new fee.' },
  INSUFFICIENT_BALANCE: { en: 'Not enough balance for this payment.', action: 'retry' },
  BANK_EMPTY: { en: 'The exchange cannot pay this amount now. Try a smaller amount or later.', action: 'retry' },
  TX_EXPIRES_SOON: { en: 'The transaction expires too soon to be sent. Nothing was sent; sign again.', action: 'retry' },
  FEE_PAYER_MISMATCH: { en: 'Pay the fee from the same account that sends the USDT.', action: 'retry' },
  ALREADY_BROADCAST: { en: 'Your wallet already sent this transfer. No fee was taken.', action: 'history' },
  RATE_LIMITED: { en: 'Too many attempts. Try again in {{retryAfterSeconds}} s.', action: 'wait', fallback: 'Too many attempts. Try again in a minute.' },
  DUPLICATE: { en: 'This signed transaction was already used. Sign a new one.', action: 'retry' },
  BATCH_IN_PROGRESS: { en: 'This batch is still being processed. Wait for it to finish.', action: 'history' },
  BATCH_CONFIRMING: { en: 'These payments are being confirmed on the network. Do not sign them again.', action: 'history' },
  NOTHING_TO_RETRY: { en: 'There is nothing to retry in this batch.', action: 'none' },
  VALIDATION_FAILED: { en: 'Some details are missing or invalid.', action: 'retry' },
  UNAUTHORIZED: { en: 'Session expired. Reopen the app.', action: 'none' },
  NOT_FOUND: { en: 'Not found.', action: 'none' },
  TX_REVERTED: { en: 'The payment failed on the network. No funds were moved.', action: 'retry' },
  IN_PROGRESS: { en: 'This payment is already being processed. Please wait.', action: 'history' },
  OUTCOME_UNKNOWN: { en: 'Your payment is being confirmed. Do not send it again.', action: 'history' },
  EXCHANGE_PENDING: { en: 'Your previous exchange is still being confirmed. Wait before exchanging again.', action: 'history' },
  PAYOUT_UNKNOWN: { en: 'Your USDT arrived; the TRX payout is being checked. Do not send again.', action: 'history' },
  FEE_UNAVAILABLE: { en: 'The fee is unavailable right now. Nothing was sent; try again shortly.', action: 'wait' },
  SERVICE_UNAVAILABLE: { en: 'The service is temporarily unavailable. Nothing was sent; try again shortly.', action: 'wait' },
  INTERNAL: { en: 'Something went wrong. Contact support with ID {{operationId}}.', action: 'none', fallback: 'Something went wrong. Contact support.' },
}

/** Placeholders each message needs, read from the envelope. */
function params(info: AppErrorInfo): Record<string, string | number | undefined> {
  return {
    minAmount: detailNumber(info, 'minAmount'),
    requiredFee: detailNumber(info, 'requiredFee'),
    maxTrx: detailNumber(info, 'maxTrx'),
    retryAfterSeconds: info.retryAfterSeconds ?? detailNumber(info, 'retryAfterSeconds'),
    operationId: info.operationId || undefined,
  }
}

export interface ErrorCopy {
  message: string
  action: ErrorAction
  /** The code is one of the backend's (spec 009 §4); the raw server message adds nothing. */
  known: boolean
}

const UNKNOWN_EN = 'It may already be sent. Check your history before trying again.'

/**
 * The user message and next step for an error. An UNKNOWN outcome always
 * reads "may already be sent, check history", whatever its code says.
 */
export function describeError(info: AppErrorInfo | undefined, t: TFunction): ErrorCopy | undefined {
  if (!info)
    return undefined
  const entry = ERROR_CODES[info.code]
  if (info.outcome === 'UNKNOWN' && entry?.action !== 'history')
    return { message: t('errors.outcomeUnknown', UNKNOWN_EN), action: 'history', known: !!entry }
  if (!entry) {
    return info.outcomeUnknown
      ? { message: t('errors.outcomeUnknown', UNKNOWN_EN), action: 'history', known: false }
      : undefined
  }
  const values = params(info)
  const needed = [...entry.en.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1])
  const complete = needed.every(key => values[key] !== undefined)
  const message = complete || !entry.fallback
    ? t(`errors.code.${info.code}`, { defaultValue: entry.en, ...values })
    : t(`errors.code.${info.code}_short`, { defaultValue: entry.fallback })
  return { message, action: entry.action, known: true }
}

/**
 * Relay refusals with proof nothing was sent (spec 009 §3-4): the only errors
 * after which the in-app wallet may retry with the standard on-chain fee.
 * Any other refusal (bad tx, fee, rate limit...) would fail the same way or
 * is not the relay's fault; UNKNOWN must never be resent.
 */
const RELAY_REFUSALS = new Set(['RELAY_REJECTED', 'SERVICE_UNAVAILABLE', 'FEE_UNAVAILABLE'])

export function isRelayRefusal(info: AppErrorInfo | undefined): boolean {
  return !!info && info.outcome === 'NOT_SENT' && RELAY_REFUSALS.has(info.code)
}
