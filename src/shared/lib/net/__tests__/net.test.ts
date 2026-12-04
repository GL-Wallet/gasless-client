import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { queryRetryDelay, retryAfterMs, retryReads, shouldRetryQuery } from '../retry'
import { MONEY_TIMEOUT_MS, READ_TIMEOUT_MS, requestTimeoutFor } from '../timeouts'

function httpError(status: number, headers: Record<string, string> = {}) {
  return new AxiosError('x', 'ERR', undefined, undefined, {
    status,
    statusText: '',
    headers,
    config: { headers: new AxiosHeaders() },
    data: {},
  })
}

describe('requestTimeoutFor', () => {
  it('money POSTs keep at least 130 s', () => {
    for (const url of ['/transfer/u1', '/transfer', 'transfer/u1', '/exchange', 'batch', 'batch/abc', '/batch/abc/recheck', '/referral/claim/1'])
      expect(requestTimeoutFor('post', url)).toBe(MONEY_TIMEOUT_MS)
    expect(MONEY_TIMEOUT_MS).toBeGreaterThanOrEqual(130_000)
  })
  it('full URLs under the base are matched by path', () => {
    expect(requestTimeoutFor('POST', 'https://api.example.com/api/transfer/1', 'https://api.example.com/api')).toBe(MONEY_TIMEOUT_MS)
  })
  it('reads and other POSTs get the short timeout', () => {
    expect(requestTimeoutFor('get', '/transfer/info/T1')).toBe(READ_TIMEOUT_MS)
    expect(requestTimeoutFor('get', '/batch/1')).toBe(READ_TIMEOUT_MS)
    expect(requestTimeoutFor('post', '/bot/subscribe')).toBe(READ_TIMEOUT_MS)
    expect(requestTimeoutFor('post', '/exchange/info')).toBe(READ_TIMEOUT_MS)
    expect(requestTimeoutFor(undefined, undefined)).toBe(READ_TIMEOUT_MS)
  })
})

describe('shouldRetryQuery', () => {
  it('retries lost connections and 5xx, at most twice', () => {
    const network = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(shouldRetryQuery(0, network)).toBe(true)
    expect(shouldRetryQuery(1, httpError(503))).toBe(true)
    expect(shouldRetryQuery(2, httpError(503))).toBe(false)
  })
  it('never retries a 4xx except 408 / 429', () => {
    expect(shouldRetryQuery(0, httpError(400))).toBe(false)
    expect(shouldRetryQuery(0, httpError(404))).toBe(false)
    expect(shouldRetryQuery(0, httpError(408))).toBe(true)
    expect(shouldRetryQuery(0, httpError(429, { 'retry-after': '2' }))).toBe(true)
    expect(shouldRetryQuery(0, httpError(429, { 'retry-after': '600' }))).toBe(false)
  })
  it('retryReads caps the count', () => {
    expect(retryReads(1)(0, httpError(500))).toBe(true)
    expect(retryReads(1)(1, httpError(500))).toBe(false)
    expect(retryReads(1)(0, httpError(422))).toBe(false)
  })
})

describe('backoff', () => {
  it('honours Retry-After (seconds and date)', () => {
    expect(retryAfterMs(httpError(429, { 'retry-after': '3' }))).toBe(3000)
    const now = Date.parse('2026-12-04T10:00:00Z')
    expect(retryAfterMs(httpError(429, { 'retry-after': 'Fri, 04 Dec 2026 10:00:05 GMT' }), now)).toBe(5000)
    expect(queryRetryDelay(0, httpError(429, { 'retry-after': '3' }))).toBe(3000)
  })
  it('grows exponentially and is capped', () => {
    for (let i = 0; i < 20; i++) {
      expect(queryRetryDelay(0, new Error('x'))).toBeLessThanOrEqual(800)
      expect(queryRetryDelay(2, new Error('x'))).toBeGreaterThanOrEqual(1600)
      expect(queryRetryDelay(10, new Error('x'))).toBeLessThanOrEqual(10_000)
    }
  })
})
