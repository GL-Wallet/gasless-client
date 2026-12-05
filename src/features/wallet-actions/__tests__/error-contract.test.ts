/**
 * Backend error contract (gasless-server spec 009 §3-4): envelope parsing,
 * user messages, the standard-fee retry rule, transfer / exchange outcome
 * mapping, the errors the send flow creates itself, the fee quote and the relay
 * status resolution.
 */
import type { AppErrorInfo } from '@/shared/lib/api-error'
import { AxiosError, AxiosHeaders } from 'axios'
import i18next from 'i18next'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEPOSIT, mockNode, newAccount, RECIPIENT } from '@/kernel/signer/__tests__/fixtures'
import { createMnemonicSigner } from '@/kernel/signer/mnemonic'
import { tronService } from '@/kernel/tron'
import { AppError, getErrorInfo, OutcomePendingError } from '@/shared/lib/api-error'
import { describeError, ERROR_CODES, isRelayRefusal } from '@/shared/lib/error-copy'
import { RELAY_POLL_FOR_MS, RELAY_POLL_MAX_MS, relayPollDelay, relayPollGivenUp, relayStatusToOutcome } from '../model/relay-status'
import { isQuoteFresh, QUOTE_MARGIN_MS, quoteMsLeft, quoteRefreshInterval, relayFeeRose } from '../transfer/model/quote'
import { classifyDispatchedError, executeUsdtTransfer } from '../transfer/model/useUsdtTransfer'

const api = vi.hoisted(() => ({
  transfer: vi.fn(),
  transferAnonymous: vi.fn(),
  getEnergyRequirementsByAddress: vi.fn(),
}))
vi.mock('@/kernel/api', () => ({ api }))
vi.mock('@/entities/user', () => ({ useUser: () => null }))
vi.mock('@/entities/wallet', () => ({}))
vi.mock('wouter/use-browser-location', () => ({ navigate: vi.fn() }))
vi.mock('@/shared/lib/analytics', () => ({ track: vi.fn() }))

const t = i18next.t.bind(i18next)
beforeAll(async () => {
  await i18next.init({ lng: 'en', resources: {} })
})

function httpError(status: number, data: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config as never, {}, {
    status,
    statusText: '',
    headers,
    config: config as never,
    data,
  })
}

function envelope(status: number, code: string, outcome: string, extra: Record<string, unknown> = {}) {
  return httpError(status, { statusCode: status, code, message: `server says ${code}`, operationId: 'op-1', outcome, retryable: false, ...extra })
}

describe('getErrorInfo reads the envelope', () => {
  it('keeps code, outcome, retryable, details and the operation id', () => {
    const info = getErrorInfo(envelope(400, 'FEE_TOO_LOW', 'NOT_SENT', { details: { requiredFee: 7.25 } }))
    expect(info).toMatchObject({ code: 'FEE_TOO_LOW', outcome: 'NOT_SENT', retryable: false, operationId: 'op-1', outcomeUnknown: false, details: { requiredFee: 7.25 } })
  })
  it('the backend verdict wins over the status: 503 NOT_SENT is known, 409 UNKNOWN is not', () => {
    expect(getErrorInfo(envelope(503, 'SERVICE_UNAVAILABLE', 'NOT_SENT')).outcomeUnknown).toBe(false)
    expect(getErrorInfo(envelope(409, 'OUTCOME_UNKNOWN', 'UNKNOWN')).outcomeUnknown).toBe(true)
  })
  it('an old backend 5xx without a verdict may have had an effect', () => {
    expect(getErrorInfo(httpError(500, { message: 'boom' })).outcomeUnknown).toBe(true)
  })
  it('ignores an outcome it does not know', () => {
    expect(getErrorInfo(envelope(400, 'X', 'MAYBE')).outcome).toBeUndefined()
  })
  it('429 reads Retry-After (header first, then details)', () => {
    expect(getErrorInfo(envelope(429, 'RATE_LIMITED', 'NOT_SENT')).retryAfterSeconds).toBeUndefined()
    expect(getErrorInfo(httpError(429, { code: 'RATE_LIMITED', outcome: 'NOT_SENT' }, { 'retry-after': '42' })).retryAfterSeconds).toBe(42)
    expect(getErrorInfo(envelope(429, 'RATE_LIMITED', 'NOT_SENT', { details: { retryAfterSeconds: 9 } })).retryAfterSeconds).toBe(9)
  })
  it('202 PENDING and client AppErrors speak the same language', () => {
    expect(getErrorInfo(new OutcomePendingError('op-2', 'tx1'))).toMatchObject({ code: 'OUTCOME_UNKNOWN', outcome: 'UNKNOWN', outcomeUnknown: true, operationId: 'op-2' })
    expect(getErrorInfo(new AppError('FEE_TOO_LOW', 'x', 'NOT_SENT', { requiredFee: 5 }))).toMatchObject({ code: 'FEE_TOO_LOW', outcome: 'NOT_SENT', details: { requiredFee: 5 } })
  })
})

describe('describeError (spec 009 §4)', () => {
  const info = (code: string, outcome: AppErrorInfo['outcome'], extra: Partial<AppErrorInfo> = {}): AppErrorInfo =>
    ({ code, outcome, operationId: 'op-9', outcomeUnknown: outcome === 'UNKNOWN', ...extra })

  it('has a message for every code of the table, with no placeholder left', () => {
    for (const code of Object.keys(ERROR_CODES)) {
      const copy = describeError(info(code, 'NOT_SENT', { details: { minAmount: 5, requiredFee: 7, maxTrx: 1 }, retryAfterSeconds: 3 }), t)
      expect(copy?.known, code).toBe(true)
      expect(copy?.message, code).not.toMatch(/\{\{|\}\}/)
    }
  })
  it('fills the placeholders from the envelope', () => {
    expect(describeError(info('FEE_TOO_LOW', 'NOT_SENT', { details: { requiredFee: 7.25 } }), t)?.message).toBe('The fee changed to 7.25 TRX. Nothing was sent; confirm the new fee.')
    expect(describeError(info('RATE_LIMITED', 'NOT_SENT', { retryAfterSeconds: 42 }), t)?.message).toBe('Too many attempts. Try again in 42 s.')
    expect(describeError(info('INTERNAL', undefined), t)?.message).toContain('op-9')
  })
  it('uses a short form when a placeholder is missing', () => {
    expect(describeError(info('FEE_TOO_LOW', 'NOT_SENT'), t)?.message).toBe('The fee changed. Nothing was sent; confirm the new fee.')
    expect(describeError(info('RATE_LIMITED', 'NOT_SENT'), t)?.message).toBe('Too many attempts. Try again in a minute.')
  })
  it('an UNKNOWN outcome never reads as failed, whatever the code', () => {
    for (const code of [...Object.keys(ERROR_CODES), 'SOMETHING_NEW']) {
      const copy = describeError(info(code, 'UNKNOWN'), t)!
      expect(copy.action, code).toBe('history')
      expect(copy.message.toLowerCase(), code).not.toContain('failed')
    }
  })
  it('a timeout (no verdict, outcome unknown) points to history', () => {
    expect(describeError({ code: 'TIMEOUT', operationId: 'x', outcomeUnknown: true }, t)).toMatchObject({ action: 'history', known: false })
  })
  it('unknown codes that were refused have no special copy', () => {
    expect(describeError({ code: 'HTTP_418', operationId: 'x', outcomeUnknown: false }, t)).toBeUndefined()
  })
})

describe('standard-fee retry is only for a relay refusal (known issue 1)', () => {
  it('relay codes with NOT_SENT', () => {
    expect(isRelayRefusal(getErrorInfo(envelope(400, 'RELAY_REJECTED', 'NOT_SENT')))).toBe(true)
    expect(isRelayRefusal(getErrorInfo(envelope(503, 'SERVICE_UNAVAILABLE', 'NOT_SENT')))).toBe(true)
    expect(isRelayRefusal(getErrorInfo(envelope(503, 'FEE_UNAVAILABLE', 'NOT_SENT')))).toBe(true)
  })
  it('not for other refusals, an unknown outcome or an old backend 4xx', () => {
    for (const code of ['TX_INVALID', 'FEE_TOO_LOW', 'TX_EXPIRES_SOON', 'FEE_PAYER_MISMATCH', 'RATE_LIMITED', 'DUPLICATE', 'AMOUNT_INVALID'])
      expect(isRelayRefusal(getErrorInfo(envelope(400, code, 'NOT_SENT'))), code).toBe(false)
    expect(isRelayRefusal(getErrorInfo(envelope(409, 'RELAY_REJECTED', 'UNKNOWN')))).toBe(false)
    expect(isRelayRefusal(getErrorInfo(httpError(400, { message: 'bad fee' })))).toBe(false)
    expect(isRelayRefusal(getErrorInfo(new Error('signing failed')))).toBe(false)
  })
})

describe('transfer outcome after dispatch', () => {
  it('nOT_SENT and FAILED are refusals', () => {
    expect(classifyDispatchedError(envelope(400, 'TX_EXPIRES_SOON', 'NOT_SENT'), 'u1').status).toBe('rejected')
    expect(classifyDispatchedError(envelope(503, 'SERVICE_UNAVAILABLE', 'NOT_SENT'), 'u1').status).toBe('rejected')
    expect(classifyDispatchedError(envelope(400, 'TX_REVERTED', 'FAILED'), 'u1').status).toBe('rejected')
    expect(classifyDispatchedError(envelope(429, 'RATE_LIMITED', 'NOT_SENT'), 'u1').status).toBe('rejected')
  })
  it('uNKNOWN is indeterminate with the txid from details', () => {
    expect(classifyDispatchedError(envelope(409, 'OUTCOME_UNKNOWN', 'UNKNOWN', { details: { usdtTxid: 'chain-tx' } }), 'u1'))
      .toMatchObject({ status: 'indeterminate', txid: 'chain-tx' })
    expect(classifyDispatchedError(envelope(500, 'INTERNAL', 'UNKNOWN'), 'u1')).toMatchObject({ status: 'indeterminate', txid: 'u1' })
    expect(classifyDispatchedError(envelope(409, 'IN_PROGRESS', 'UNKNOWN'), 'u1').status).toBe('indeterminate')
  })
  it('409 ALREADY_BROADCAST: the wallet sent it; followed as sent, no failure', () => {
    expect(classifyDispatchedError(envelope(409, 'ALREADY_BROADCAST', 'NOT_SENT', { details: { txid: 'w-tx', chainResult: 'SUCCESS' } }), 'u1'))
      .toEqual({ status: 'success', txid: 'w-tx', alreadyBroadcast: true })
  })
  it('202 PENDING is indeterminate', () => {
    expect(classifyDispatchedError(new OutcomePendingError('op', 'p-tx'), 'u1')).toMatchObject({ status: 'indeterminate', txid: 'p-tx' })
  })
  it('a 4xx with no outcome is NOT proof nothing was sent (SF-1); a stated NOT_SENT is', () => {
    expect(classifyDispatchedError(httpError(409), 'u1').status).toBe('indeterminate')
    expect(classifyDispatchedError(httpError(502), 'u1').status).toBe('indeterminate')
    expect(classifyDispatchedError(new AxiosError('timeout', 'ECONNABORTED'), 'u1').status).toBe('indeterminate')
    expect(classifyDispatchedError(new Error('broadcast threw'), 'u1').status).toBe('indeterminate')
    // The signed payment + fee txs were already posted: only the server may claim
    // "refused before broadcast", and it does that by sending `outcome: NOT_SENT`.
    // A bare 400 (proxy page, unparseable body) must not offer a retry.
    expect(classifyDispatchedError(httpError(400), 'u1').status).toBe('indeterminate')
    expect(classifyDispatchedError(envelope(400, 'TX_INVALID', 'NOT_SENT'), 'u1').status).toBe('rejected')
  })
})
describe('the dispatched relay call says what happened (SF-1)', () => {
  // The branch that decides is `submitted === true` inside executeUsdtTransfer:
  // the signed payment and fee transactions were already POSTed to the relay.
  const me = newAccount()
  beforeEach(() => {
    mockNode()
    vi.spyOn(tronService, 'getAccountEnergy').mockResolvedValue(0)
    api.getEnergyRequirementsByAddress.mockResolvedValue(65_000)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    api.transfer.mockReset()
  })

  const attempt = () => executeUsdtTransfer({ id: 'u1' }, {
    recipientAddress: RECIPIENT,
    depositAddress: DEPOSIT,
    transferAmount: 25.5,
    transactionFee: 3.5,
    signer: createMnemonicSigner(me.privateKey),
    optimization: true,
  })

  it('a 400 with no outcome after the POST is indeterminate, never a retry offer', async () => {
    api.transfer.mockRejectedValue(httpError(400))
    const outcome = await attempt()
    expect(outcome.status).toBe('indeterminate')
    // The signed payment tx is kept, so the user can still look it up.
    expect((outcome as { txid?: string }).txid).toMatch(/^[0-9a-f]{64}$/)
  })

  it('fee_too_low with NOT_SENT is still a refusal, with its retry copy', async () => {
    api.transfer.mockRejectedValue(envelope(400, 'FEE_TOO_LOW', 'NOT_SENT', { details: { requiredFee: 4.2 } }))
    const outcome = await attempt()
    expect(outcome.status).toBe('rejected')
    const info = getErrorInfo((outcome as { error: unknown }).error)
    expect(info).toMatchObject({ code: 'FEE_TOO_LOW', outcome: 'NOT_SENT', outcomeUnknown: false })
    expect(describeError(info, t)).toMatchObject({ action: 'retry', known: true })
  })

  it('a 2xx without a txid is OUTCOME_UNKNOWN, not a bare English Error', async () => {
    api.transfer.mockResolvedValue({})
    const outcome = await attempt()
    expect(outcome.status).toBe('indeterminate')
    const info = getErrorInfo((outcome as { error: unknown }).error)
    expect(info).toMatchObject({ code: 'OUTCOME_UNKNOWN', outcomeUnknown: true })
    expect(describeError(info, t)?.action).toBe('history')
  })
})

describe('the flow\'s own failures carry a code from the table (SF-3)', () => {
  // The four failures the send flow raises itself. As CLIENT / a bare Error they
  // had no copy, so the result screen printed the English diagnostic instead.
  const own: Array<[string, AppError, string]> = [
    ['a re-tap while the same transfer is in flight', new AppError('IN_PROGRESS', 'Transfer already in progress', 'UNKNOWN'), 'history'],
    ['missing fee details', new AppError('FEE_UNAVAILABLE', 'Transfer was not started: fee details are missing', 'NOT_SENT'), 'wait'],
    // A pre-sign quote refresh that failed: nothing was signed, so nothing was sent.
    ['a fee quote that could not be refreshed', new AppError('FEE_UNAVAILABLE', 'The fee quote could not be refreshed before signing', 'NOT_SENT'), 'wait'],
  ]

  it('each one reads from the locale tables, never from its English message', () => {
    for (const [label, error, action] of own) {
      const info = getErrorInfo(error)
      expect(info.code, label).toBe(error.code)
      const copy = describeError(info, t)!
      expect(copy.known, label).toBe(true)
      expect(copy.action, label).toBe(action)
      expect(copy.message, label).toBe(ERROR_CODES[error.code].en)
    }
  })

  it('a failure before signing is not upgraded to "may already be sent" (SF-2)', () => {
    const info = getErrorInfo(new AppError('FEE_UNAVAILABLE', 'The fee quote could not be refreshed before signing', 'NOT_SENT'))
    expect(info.outcomeUnknown).toBe(false)
    expect(describeError(info, t)?.action).not.toBe('history')
    // What the same failure read like when the transport error was passed on: a
    // network failure may have reached the relay, so it offers no retry.
    expect(describeError(getErrorInfo(new AxiosError('Network Error', 'ERR_NETWORK')), t)?.action).toBe('history')
  })

  it('without a code the old shape has no copy at all, so the raw message showed', () => {
    const info = getErrorInfo(new Error('Transfer already in progress'))
    expect(info.code).toBe('CLIENT')
    expect(info.serverMessage).toBe('Transfer already in progress')
    expect(describeError(info, t)).toBeUndefined()
  })
})

describe('fee quote (10 minutes)', () => {
  const now = Date.parse('2026-12-04T12:00:00Z')
  const at = (ms: number) => ({ quoteExpiresAt: new Date(now + ms).toISOString() })
  it('fresh only with more than the margin left', () => {
    expect(isQuoteFresh(at(QUOTE_MARGIN_MS + 1000), now)).toBe(true)
    expect(isQuoteFresh(at(QUOTE_MARGIN_MS - 1000), now)).toBe(false)
    expect(isQuoteFresh(at(-1), now)).toBe(false)
    expect(isQuoteFresh({ quoteExpiresAt: 'garbage' }, now)).toBe(false)
  })
  it('an old backend without a quote never expires', () => {
    expect(quoteMsLeft({}, now)).toBe(Number.POSITIVE_INFINITY)
    expect(quoteRefreshInterval({}, now)).toBe(false)
  })
  it('refreshes shortly before expiry, never faster than 5 s', () => {
    expect(quoteRefreshInterval(at(10 * 60_000), now)).toBe(10 * 60_000 - QUOTE_MARGIN_MS)
    expect(quoteRefreshInterval(at(1000), now)).toBe(5000)
  })
})

describe('relay status settles an unknown outcome', () => {
  const base = { txid: 't1', kind: 'TRANSFER' as const, final: true }
  it('transfer SUCCESS -> submitted; PENDING -> still open', () => {
    expect(relayStatusToOutcome('transfer', 'USDT', { ...base, state: 'SUCCESS' })).toMatchObject({ status: 'submitted', txid: 't1' })
    expect(relayStatusToOutcome('transfer', 'USDT', { ...base, state: 'PENDING', final: false })).toBeNull()
  })
  it('nOT_SENT / FAILED only when final', () => {
    expect(relayStatusToOutcome('transfer', 'USDT', { ...base, state: 'NOT_SENT' })).toMatchObject({ status: 'failed', error: { code: 'TX_EXPIRED' } })
    expect(relayStatusToOutcome('transfer', 'USDT', { ...base, state: 'FAILED' })).toMatchObject({ status: 'failed', error: { code: 'TX_REVERTED', outcome: 'FAILED' } })
    expect(relayStatusToOutcome('transfer', 'USDT', { ...base, state: 'FAILED', final: false })).toBeNull()
  })
  it('exchange is done only once the TRX payout is paid', () => {
    expect(relayStatusToOutcome('exchange', 'USDT', { ...base, kind: 'EXCHANGE', state: 'SUCCESS', payout: { state: 'PENDING' } })).toBeNull()
    expect(relayStatusToOutcome('exchange', 'USDT', { ...base, kind: 'EXCHANGE', state: 'SUCCESS', payout: { state: 'REVIEW' } })).toBeNull()
    expect(relayStatusToOutcome('exchange', 'USDT', { ...base, kind: 'EXCHANGE', state: 'SUCCESS', payout: { state: 'PAID', txid: 'trx-1' } }))
      .toMatchObject({ status: 'submitted', token: 'TRX', txid: 'trx-1' })
  })
})

describe('review fixes', () => {
  it('the standard-fee retry never trips the relay-fee check (it was always refused)', () => {
    expect(relayFeeRose(3.5, undefined, false)).toBe(false)
    expect(relayFeeRose(3.5, Number.POSITIVE_INFINITY, true)).toBe(false)
    expect(relayFeeRose(3.5, 2.8, false)).toBe(false)
    expect(relayFeeRose(3.5, 2.8, true)).toBe(true)
    expect(relayFeeRose(2.8, 2.8, true)).toBe(false)
    expect(relayFeeRose(0.1 + 0.2, 0.3, true)).toBe(false)
  })
  it('aLREADY_BROADCAST whose own broadcast failed on chain is not a success', () => {
    expect(classifyDispatchedError(envelope(409, 'ALREADY_BROADCAST', 'NOT_SENT', { details: { txid: 'w', chainResult: 'REVERT' } }), 'u1'))
      .toMatchObject({ status: 'rejected' })
    expect(getErrorInfo((classifyDispatchedError(envelope(409, 'ALREADY_BROADCAST', 'NOT_SENT', { details: { txid: 'w', chainResult: 'OUT_OF_ENERGY' } }), 'u1') as { error: unknown }).error).code).toBe('TX_REVERTED')
  })
  it('iNTERNAL without an id still reads cleanly', () => {
    expect(describeError({ code: 'INTERNAL', operationId: '', outcomeUnknown: false }, t)?.message).toBe('Something went wrong. Contact support.')
  })
})

describe('relay status polling (202 / unknown outcome)', () => {
  it('backs off from 2 s up to 15 s and gives up after 2 minutes', () => {
    expect(relayPollDelay(0, 0)).toBe(2_000)
    expect(relayPollDelay(1, 2_000)).toBe(2_000)
    expect(relayPollDelay(2, 4_000)).toBe(3_000)
    expect(relayPollDelay(3, 7_000)).toBe(4_500)
    expect(relayPollDelay(20, 60_000)).toBe(RELAY_POLL_MAX_MS)
    expect(relayPollDelay(20, RELAY_POLL_FOR_MS - 1_000)).toBe(1_000)
    expect(relayPollDelay(20, RELAY_POLL_FOR_MS)).toBe(false)
    expect(RELAY_POLL_FOR_MS).toBe(120_000)
  })
  it('a closed window is reported, so the page is not left silent (4.1/4.2)', () => {
    // Still asking: nothing extra to say on the unknown page.
    expect(relayPollGivenUp(0)).toBe(false)
    expect(relayPollGivenUp(RELAY_POLL_FOR_MS - 1_000)).toBe(false)
    // The poll is over with no final state: the page adds "taking longer than usual".
    expect(relayPollGivenUp(RELAY_POLL_FOR_MS)).toBe(true)
    expect(relayPollGivenUp(RELAY_POLL_FOR_MS + 5_000)).toBe(true)
    // Same moment the poll stops asking, whatever it had polled so far.
    for (const elapsed of [0, 60_000, RELAY_POLL_FOR_MS - 1, RELAY_POLL_FOR_MS, RELAY_POLL_FOR_MS + 1])
      expect(relayPollGivenUp(elapsed), String(elapsed)).toBe(relayPollDelay(3, elapsed) === false)
  })
})
