import axios, { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSessionExpired, isSessionExpiredError, markSessionExpired, resetSessionExpired, shouldMarkSessionExpired, watchSession } from '../session'

// The interceptor asks the runtime; tests drive it directly.
const { runtime } = vi.hoisted(() => ({ runtime: { telegram: false } }))
vi.mock('@/shared/lib/runtime', () => ({ isTelegramRuntime: () => runtime.telegram }))

const TMA = 'tma query_id=AA&user=%7B%22id%22%3A1%7D&auth_date=1&hash=abc'

function httpError(status: number, data: unknown, authorization?: string) {
  const config = { headers: new AxiosHeaders() }
  if (authorization)
    config.headers.set('Authorization', authorization)
  return new AxiosError('x', 'ERR', config, null, { status, statusText: '', headers: {}, config, data })
}

/** An axios instance whose every request answers `status` / `data`, and whose config is `defaults`. */
function failingInstance(status: number, data: unknown, defaults?: Record<string, string>) {
  const instance = axios.create({
    headers: defaults,
    adapter: async (config) => {
      throw Object.assign(httpError(status, data), { config })
    },
  })
  watchSession(instance)
  return instance
}

afterEach(() => {
  resetSessionExpired()
  runtime.telegram = false
})

describe('session expiry (initData older than 24 h)', () => {
  it('a 403 UNAUTHORIZED or a code-less 401/403 means the session expired', () => {
    expect(isSessionExpiredError(httpError(403, { code: 'UNAUTHORIZED', outcome: 'NOT_SENT' }))).toBe(true)
    expect(isSessionExpiredError(httpError(401, { message: 'Unauthorized' }))).toBe(true)
    expect(isSessionExpiredError(httpError(403, { code: 'NOT_FOUND' }))).toBe(false)
    expect(isSessionExpiredError(httpError(503, { code: 'SERVICE_UNAVAILABLE' }))).toBe(false)
    expect(isSessionExpiredError(new Error('offline'))).toBe(false)
  })

  it('after the first 403 no further request leaves the app', async () => {
    runtime.telegram = true
    let sent = 0
    const instance = axios.create({
      headers: { Authorization: TMA },
      adapter: async (config) => {
        sent += 1
        throw Object.assign(httpError(403, { code: 'UNAUTHORIZED' }), { config })
      },
    })
    watchSession(instance)
    await expect(instance.get('/a')).rejects.toBeTruthy()
    expect(isSessionExpired()).toBe(true)
    await expect(instance.get('/b')).rejects.toMatchObject({ code: 'ERR_SESSION_EXPIRED' })
    expect(sent).toBe(1)
  })
})

describe('shouldMarkSessionExpired: only an authenticated Telegram request can expire', () => {
  it('(a) web build + no Authorization + 403 UNAUTHORIZED => false', () => {
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: undefined, inTelegram: false })).toBe(false)
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: null, inTelegram: false })).toBe(false)
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: '', inTelegram: false })).toBe(false)
  })

  it('(a) web build + the empty `tma ` default header + 403 => false', () => {
    // axios.ts always sends `tma <initData>`; outside Telegram initData is empty, so the header is `tma `.
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: 'tma ', inTelegram: false })).toBe(false)
  })

  it('(b) telegram + `tma x` + 403 UNAUTHORIZED => true', () => {
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: TMA, inTelegram: true })).toBe(true)
    expect(shouldMarkSessionExpired({ status: 401, code: 'UNAUTHORIZED', authorization: 'tma x', inTelegram: true })).toBe(true)
    // Nest's default body has no code at all.
    expect(shouldMarkSessionExpired({ status: 401, code: undefined, authorization: 'tma x', inTelegram: true })).toBe(true)
  })

  it('(b) telegram + the wallet session header (spec 007) => true', () => {
    expect(shouldMarkSessionExpired({ status: 401, code: 'UNAUTHORIZED', authorization: 'Wallet abc123', inTelegram: true })).toBe(true)
  })

  it('(c) telegram + no header + 403 => false', () => {
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: undefined, inTelegram: true })).toBe(false)
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: 'tma ', inTelegram: true })).toBe(false)
    expect(shouldMarkSessionExpired({ status: 403, code: 'UNAUTHORIZED', authorization: 'Basic abc', inTelegram: true })).toBe(false)
  })

  it('(d) a 500 is never an expired session', () => {
    expect(shouldMarkSessionExpired({ status: 500, code: 'UNAUTHORIZED', authorization: TMA, inTelegram: true })).toBe(false)
    expect(shouldMarkSessionExpired({ status: 500, code: undefined, authorization: TMA, inTelegram: true })).toBe(false)
  })

  it('only UNAUTHORIZED (or no code) counts, whatever the header', () => {
    expect(shouldMarkSessionExpired({ status: 403, code: 'NOT_FOUND', authorization: TMA, inTelegram: true })).toBe(false)
    expect(shouldMarkSessionExpired({ status: 404, code: 'UNAUTHORIZED', authorization: TMA, inTelegram: true })).toBe(false)
  })
})

describe('watchSession: the overlay follows shouldMarkSessionExpired', () => {
  it('(a) web build + no Authorization + 403 leaves the session alone (the app keeps rendering)', async () => {
    const instance = failingInstance(403, { code: 'UNAUTHORIZED' })
    await expect(instance.get('/buy/config')).rejects.toMatchObject({ response: { status: 403 } })
    // markSessionExpired() is what flips this flag; it was not called.
    expect(isSessionExpired()).toBe(false)
    // And the next request still leaves the app (no ERR_SESSION_EXPIRED short-circuit).
    await expect(instance.get('/buy/config')).rejects.toMatchObject({ response: { status: 403 } })
  })

  it('a genuine expiry (telegram + tma header + 403) still marks the session expired', async () => {
    runtime.telegram = true
    const instance = failingInstance(403, { code: 'UNAUTHORIZED' }, { Authorization: 'tma x' })
    await expect(instance.get('/profile')).rejects.toBeTruthy()
    expect(isSessionExpired()).toBe(true)
  })

  it('telegram + no header + 403 does not mark the session expired', async () => {
    runtime.telegram = true
    const instance = failingInstance(403, { code: 'UNAUTHORIZED' })
    await expect(instance.get('/buy/config')).rejects.toBeTruthy()
    expect(isSessionExpired()).toBe(false)
  })

  it('markSessionExpired is idempotent', () => {
    markSessionExpired()
    markSessionExpired()
    expect(isSessionExpired()).toBe(true)
  })
})
