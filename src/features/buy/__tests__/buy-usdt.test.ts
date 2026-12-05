import type { BuyConfig, BuySessionRequest } from '../model/api'
import type { BuyAvailable, BuyConfigState } from '../model/config'
import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { canPay, classifyConfigError, isTerminalConfig, toAvailable, unusableReason } from '../model/config'
import { defaultFiat, FIAT_DECIMALS, isPayableAmount } from '../model/helpers'
import { classifySessionError, isStartingPurchase, startPurchase } from '../model/purchase'

const api = vi.hoisted(() => ({ getConfig: vi.fn(), createSession: vi.fn() }))
vi.mock('../model/api', () => ({ buyApi: api }))

const ADDRESS = 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf'

const AVAILABLE: BuyAvailable = {
  state: 'available',
  provider: 'guardarian',
  fiats: ['UAH', 'EUR', 'USD'],
  minFiat: 10,
  maxFiat: 1_000,
}

function available(over: Partial<BuyAvailable> = {}): BuyConfigState {
  return { ...AVAILABLE, ...over }
}

function httpError(status: number, data: unknown = {}) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config as never, {}, {
    status,
    statusText: '',
    headers: {},
    config: config as never,
    data,
  })
}

function networkError() {
  return new AxiosError('Network Error', 'ERR_NETWORK')
}

function timeoutError() {
  return new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED')
}

/** `startPurchase` with the real (mocked) api module wired in, as the hook does. */
function start(fiat: string, amount: number, config: BuyConfigState = available()) {
  return startPurchase(fiat, amount, { config, address: ADDRESS, createSession: api.createSession })
}

describe('defaultFiat', () => {
  it('prefers UAH', () => {
    expect(defaultFiat({ fiats: ['EUR', 'UAH', 'USD'] })).toBe('UAH')
  })

  it('falls back to the first configured fiat', () => {
    expect(defaultFiat({ fiats: ['KZT', 'EUR'] })).toBe('KZT')
  })

  it('falls back to USD without a config, an empty list or unusable codes', () => {
    expect(defaultFiat(null)).toBe('USD')
    expect(defaultFiat(undefined)).toBe('USD')
    expect(defaultFiat({})).toBe('USD')
    expect(defaultFiat({ fiats: [] })).toBe('USD')
    expect(defaultFiat({ fiats: ['', '  '] })).toBe('USD')
  })

  it('reads the codes as the server sends them, trimmed and upper case', () => {
    expect(defaultFiat({ fiats: [' uah '] })).toBe('UAH')
    expect(defaultFiat({ fiats: [' eur '] })).toBe('EUR')
  })

  it('accepts the config state as it is', () => {
    expect(defaultFiat(AVAILABLE)).toBe('UAH')
    expect(defaultFiat({ state: 'loading' })).toBe('USD')
    // Every settled state carries a `retry` now; `defaultFiat` only reads `state`.
    const states: BuyConfigState[] = [
      { state: 'unavailable', retry: vi.fn() },
      { state: 'offline', retry: vi.fn() },
      { state: 'error', retry: vi.fn() },
    ]
    for (const state of states)
      expect(defaultFiat(state)).toBe('USD')
  })
})

describe('isPayableAmount', () => {
  it('needs a finite, positive amount inside the limits', () => {
    expect(isPayableAmount(50, 10, 1_000)).toBe(true)
    expect(isPayableAmount(0)).toBe(false)
    expect(isPayableAmount(-1)).toBe(false)
    expect(isPayableAmount(Number.NaN)).toBe(false)
    expect(isPayableAmount(Number.POSITIVE_INFINITY)).toBe(false)
    expect(isPayableAmount(9.99, 10)).toBe(false)
    expect(isPayableAmount(1_000.01, undefined, 1_000)).toBe(false)
  })

  it('takes exactly the min and exactly the max (both bounds are inclusive)', () => {
    expect(isPayableAmount(10, 10, 1_000)).toBe(true)
    expect(isPayableAmount(1_000, 10, 1_000)).toBe(true)
    expect(canPay(10, { ...AVAILABLE })).toBe(true)
    expect(canPay(1_000, { ...AVAILABLE })).toBe(true)
  })

  it('refuses more than FIAT_DECIMALS decimals: a fiat charge has whole cents', () => {
    expect(FIAT_DECIMALS).toBe(2)
    expect(isPayableAmount(10.005, 10, 1_000)).toBe(false)
    expect(isPayableAmount(50.123, 10, 1_000)).toBe(false)
    expect(isPayableAmount(50.12, 10, 1_000)).toBe(true)
    expect(isPayableAmount(50.1, 10, 1_000)).toBe(true)
    // 0.07 * 100 is 7.000000000000001 in binary floating point: still cents.
    expect(isPayableAmount(0.07)).toBe(true)
  })

  it('canPay is the same rule, read off the config', () => {
    expect(canPay(50, AVAILABLE)).toBe(true)
    expect(canPay(9.99, AVAILABLE)).toBe(false)
    expect(canPay(1_000.01, AVAILABLE)).toBe(false)
    expect(canPay(50.123, AVAILABLE)).toBe(false)
    expect(canPay(Number.NaN, AVAILABLE)).toBe(false)
  })
})

describe('starting a purchase', () => {
  beforeEach(() => api.createSession.mockReset())

  it('refuses a non-finite, zero or negative amount without calling the server', async () => {
    for (const amount of [Number.NaN, Number.POSITIVE_INFINITY, 0, -5]) {
      expect(await start('UAH', amount)).toEqual({ ok: false, reason: 'invalid-amount' })
    }
    expect(api.createSession).not.toHaveBeenCalled()
  })

  it('refuses an amount below the min, above the max or with a third decimal', async () => {
    expect(await start('UAH', 9.99)).toEqual({ ok: false, reason: 'invalid-amount' })
    expect(await start('UAH', 1_000.01)).toEqual({ ok: false, reason: 'invalid-amount' })
    expect(await start('UAH', 50.123)).toEqual({ ok: false, reason: 'invalid-amount' })
    expect(api.createSession).not.toHaveBeenCalled()
  })

  it('accepts exactly the min and exactly the max', async () => {
    api.createSession.mockResolvedValue({ url: 'https://guardarian.example/checkout' })
    expect(await start('UAH', 10)).toEqual({ ok: true, url: 'https://guardarian.example/checkout' })
    expect(await start('UAH', 1_000)).toEqual({ ok: true, url: 'https://guardarian.example/checkout' })
    expect(api.createSession).toHaveBeenCalledTimes(2)
  })

  it('refuses a fiat the provider does not take', async () => {
    expect(await start('GBP', 50)).toEqual({ ok: false, reason: 'unsupported-fiat' })
    expect(await start('', 50)).toEqual({ ok: false, reason: 'unsupported-fiat' })
    expect(api.createSession).not.toHaveBeenCalled()
  })

  it('is unavailable while the config is loading, unavailable, offline or failed', async () => {
    const configs: BuyConfigState[] = [
      { state: 'loading' },
      { state: 'unavailable', retry: vi.fn() },
      { state: 'offline', retry: vi.fn() },
      { state: 'error', retry: vi.fn() },
    ]
    for (const config of configs)
      expect(await start('UAH', 50, config)).toEqual({ ok: false, reason: 'unavailable' })
    expect(api.createSession).not.toHaveBeenCalled()
  })

  it('returns the url from the provider session, without opening anything', async () => {
    // The data layer must not open the checkout URL: the caller (UI) does.
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    api.createSession.mockResolvedValue({ url: 'https://guardarian.example/checkout?api_key=k' })

    expect(await start('uah', 50)).toEqual({ ok: true, url: 'https://guardarian.example/checkout?api_key=k' })
    expect(api.createSession).toHaveBeenCalledWith({ address: ADDRESS, fiat: 'UAH', amount: 50 } satisfies BuySessionRequest)
    expect(open).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('a 503 is "unavailable", a 400 is "rejected", anything else is "failed"', async () => {
    api.createSession.mockRejectedValueOnce(httpError(503))
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'unavailable' })
    api.createSession.mockRejectedValueOnce(httpError(400))
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'rejected' })
    api.createSession.mockRejectedValueOnce(networkError())
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'failed' })
    api.createSession.mockRejectedValueOnce(new Error('boom'))
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'failed' })
  })

  it('never runs two starts for one address at once, and frees the guard afterwards', async () => {
    let release: (value: { url: string }) => void = () => {}
    const gate = new Promise<{ url: string }>((resolve) => {
      release = resolve
    })
    api.createSession.mockImplementationOnce(() => gate)
    api.createSession.mockResolvedValue({ url: 'https://guardarian.example/checkout' })

    const first = start('UAH', 50)
    expect(isStartingPurchase(ADDRESS)).toBe(true)
    // The second tap lands before the first has an answer.
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'busy' })

    release({ url: 'https://guardarian.example/checkout' })
    expect(await first).toEqual({ ok: true, url: 'https://guardarian.example/checkout' })
    expect(api.createSession).toHaveBeenCalledTimes(1)
    expect(isStartingPurchase(ADDRESS)).toBe(false)

    // Released in `finally`: the next attempt runs again.
    expect(await start('UAH', 50)).toEqual({ ok: true, url: 'https://guardarian.example/checkout' })
    expect(api.createSession).toHaveBeenCalledTimes(2)
  })

  it('frees the guard when the session request fails', async () => {
    api.createSession.mockRejectedValueOnce(networkError())
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'failed' })
    expect(isStartingPurchase(ADDRESS)).toBe(false)
  })

  it('a session answer without a url is not a purchase', async () => {
    api.createSession.mockResolvedValue({ url: '' })
    expect(await start('UAH', 50)).toEqual({ ok: false, reason: 'failed' })
  })

  it('does not call the server without an address', async () => {
    const result = await startPurchase('UAH', 50, { config: available(), address: '  ', createSession: api.createSession })
    expect(result).toEqual({ ok: false, reason: 'failed' })
    expect(api.createSession).not.toHaveBeenCalled()
  })
})

describe('classifySessionError', () => {
  it('maps the provider-not-configured answers to unavailable', () => {
    expect(classifySessionError(httpError(503))).toBe('unavailable')
    expect(classifySessionError(httpError(501))).toBe('unavailable')
    expect(classifySessionError(httpError(500))).toBe('failed')
    expect(classifySessionError(networkError())).toBe('failed')
    expect(classifySessionError(timeoutError())).toBe('failed')
    expect(classifySessionError(new Error('x'))).toBe('failed')
  })

  it('a 400/422 is "rejected": the provider refused this request', () => {
    expect(classifySessionError(httpError(400))).toBe('rejected')
    expect(classifySessionError(httpError(422))).toBe('rejected')
  })

  it('names a stale-bounds refusal so the screen can refresh the limits', () => {
    expect(classifySessionError(httpError(400, { code: 'AMOUNT_TOO_LOW' }))).toBe('invalid-amount')
    expect(classifySessionError(httpError(400, { code: 'AMOUNT_ABOVE_LIMIT' }))).toBe('invalid-amount')
    expect(classifySessionError(httpError(422, { code: 'AMOUNT_ABOVE_LIMIT' }))).toBe('invalid-amount')
    expect(classifySessionError(httpError(400, { code: 'SOMETHING_ELSE' }))).toBe('rejected')
    expect(classifySessionError(httpError(400, { code: 42 }))).toBe('rejected')
    expect(classifySessionError(httpError(503, { code: 'AMOUNT_ABOVE_LIMIT' }))).toBe('unavailable')
  })
})

describe('the config answer', () => {
  const CONFIG: BuyConfig = { available: true, provider: 'guardarian', fiats: ['uah', 'UAH', 'eur'], minFiat: 10, maxFiat: 1_000 }

  it('reads an available config: codes trimmed, deduplicated, limits as numbers', () => {
    expect(toAvailable(CONFIG)).toEqual({ state: 'available', provider: 'guardarian', fiats: ['UAH', 'EUR'], minFiat: 10, maxFiat: 1_000 })
  })

  it('is not available without a provider or when the server says so', () => {
    expect(toAvailable({ ...CONFIG, available: false })).toBeUndefined()
    expect(toAvailable({ ...CONFIG, provider: null })).toBeUndefined()
    expect(toAvailable(undefined)).toBeUndefined()
  })

  it('a config with no usable fiat is not available: the caller falls back', () => {
    expect(toAvailable({ ...CONFIG, fiats: [] })).toBeUndefined()
    expect(toAvailable({ ...CONFIG, fiats: ['', ' '] })).toBeUndefined()
  })

  it('an available answer with a missing or inverted limit pair is unusable', () => {
    expect(toAvailable({ ...CONFIG, minFiat: null })).toBeUndefined()
    expect(toAvailable({ ...CONFIG, maxFiat: null })).toBeUndefined()
    expect(toAvailable({ ...CONFIG, minFiat: undefined, maxFiat: undefined })).toBeUndefined()
    expect(toAvailable({ ...CONFIG, minFiat: Number.NaN })).toBeUndefined()
    expect(toAvailable({ ...CONFIG, minFiat: 1_000, maxFiat: 10 })).toBeUndefined()
    // min === max is a single price, not an inverted range.
    expect(toAvailable({ ...CONFIG, minFiat: 100, maxFiat: 100 })).toEqual({ state: 'available', provider: 'guardarian', fiats: ['UAH', 'EUR'], minFiat: 100, maxFiat: 100 })
  })

  it('names why an available answer was downgraded, so the caller can log it', () => {
    expect(unusableReason(CONFIG)).toBeNull()
    expect(unusableReason({ ...CONFIG, available: false })).toBe('no-provider')
    expect(unusableReason({ ...CONFIG, provider: null })).toBe('no-provider')
    expect(unusableReason({ ...CONFIG, fiats: [] })).toBe('no-fiats')
    expect(unusableReason({ ...CONFIG, fiats: [' ', ''] })).toBe('no-fiats')
    expect(unusableReason({ ...CONFIG, minFiat: null })).toBe('inverted-limits')
    expect(unusableReason({ ...CONFIG, maxFiat: null })).toBe('inverted-limits')
    expect(unusableReason({ ...CONFIG, minFiat: 1_000, maxFiat: 10 })).toBe('inverted-limits')
  })

  it('an unreachable server or an old backend (404) is never "no on-ramp here" by accident', () => {
    // No answer at all: a lost connection, not an unsupported region.
    expect(classifyConfigError(networkError())).toBe('offline')
    expect(classifyConfigError(timeoutError())).toBe('offline')
    expect(classifyConfigError(httpError(429))).toBe('offline')
    expect(classifyConfigError(httpError(408))).toBe('offline')
    // The server answered "no on-ramp here".
    expect(classifyConfigError(httpError(404))).toBe('unavailable')
    expect(classifyConfigError(httpError(401))).toBe('unavailable')
    expect(classifyConfigError(httpError(403))).toBe('unavailable')
    expect(classifyConfigError(httpError(503))).toBe('unavailable')
    expect(classifyConfigError(httpError(501))).toBe('unavailable')
  })

  it('only an unexpected server 5xx is an error', () => {
    expect(classifyConfigError(httpError(500))).toBe('error')
    expect(classifyConfigError(httpError(502))).toBe('error')
    expect(classifyConfigError(new Error('boom'))).toBe('error')
  })

  it('tells a settled answer from the skeleton', () => {
    expect(isTerminalConfig({ state: 'loading' })).toBe(false)
    expect(isTerminalConfig(available())).toBe(true)
    expect(isTerminalConfig({ state: 'unavailable', retry: vi.fn() })).toBe(true)
    expect(isTerminalConfig({ state: 'offline', retry: vi.fn() })).toBe(true)
    expect(isTerminalConfig({ state: 'error', retry: vi.fn() })).toBe(true)
  })
})
