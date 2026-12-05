import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { getErrorInfo } from '@/shared/lib/api-error'
import { exchangeMayHaveHappened } from '../exchange/model/useExchange'

vi.mock('@/entities/wallet', () => ({ isExternalWallet: () => false, isMnemonicWallet: () => true, useWallet: () => ({}) }))
vi.mock('@/kernel/api', () => ({ api: {} }))
vi.mock('@/shared/lib/i18n', () => ({ default: { t: (k: string) => k } }))
vi.mock('@/shared/lib/telegram', () => ({ holdClosingConfirmation: () => () => {} }))
vi.mock('wouter/use-browser-location', () => ({ navigate: vi.fn() }))
vi.mock('../model/useSigner', () => ({ useObtainSigner: () => vi.fn() }))
vi.mock('@/shared/lib/analytics', () => ({ track: vi.fn() }))

function http(status: number, data: Record<string, unknown> = {}) {
  const config = { headers: new AxiosHeaders() }
  return getErrorInfo(new AxiosError('x', 'ERR', config as never, {}, { status, statusText: '', headers: {}, config: config as never, data }))
}

describe('exchange: may it have happened after the POST?', () => {
  it('follows the backend verdict', () => {
    expect(exchangeMayHaveHappened(http(409, { code: 'EXCHANGE_PENDING', outcome: 'NOT_SENT' }))).toBe(false)
    // Even if the backend marks it UNKNOWN: its txid is the earlier exchange, this one was not sent.
    expect(exchangeMayHaveHappened(http(409, { code: 'EXCHANGE_PENDING', outcome: 'UNKNOWN', details: { usdtTxid: 'old' } }))).toBe(false)
    expect(exchangeMayHaveHappened(http(409, { code: 'PAYOUT_UNKNOWN', outcome: 'UNKNOWN' }))).toBe(true)
    expect(exchangeMayHaveHappened(http(503, { code: 'SERVICE_UNAVAILABLE', outcome: 'NOT_SENT' }))).toBe(false)
    expect(exchangeMayHaveHappened(http(400, { code: 'BANK_EMPTY', outcome: 'NOT_SENT' }))).toBe(false)
  })
  it('old backend: 409, 5xx and timeouts may have', () => {
    expect(exchangeMayHaveHappened(http(409))).toBe(true)
    expect(exchangeMayHaveHappened(http(500))).toBe(true)
    expect(exchangeMayHaveHappened(getErrorInfo(new AxiosError('t', 'ECONNABORTED')))).toBe(true)
    expect(exchangeMayHaveHappened(http(400))).toBe(false)
  })
})
