import { AxiosError, AxiosHeaders, CanceledError } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { describeError } from '../../global-errors'
import { getConnectivity, isNetworkFailure, reportNetworkResult } from '../connectivity'
import { fetchTextWithTimeout, TimeoutError, withTimeout } from '../with-timeout'

vi.mock('@/shared/lib/analytics', () => ({ track: vi.fn() }))

describe('withTimeout', () => {
  it('rejects a promise that never settles', async () => {
    vi.useFakeTimers()
    const pending = withTimeout(new Promise(() => {}), 1000)
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError)
    vi.advanceTimersByTime(1000)
    await assertion
    vi.useRealTimers()
  })
  it('passes values and errors through', async () => {
    await expect(withTimeout(Promise.resolve(1), 50)).resolves.toBe(1)
    await expect(withTimeout(Promise.reject(new Error('x')), 50)).rejects.toThrow('x')
  })
  it('uses a custom error', async () => {
    await expect(withTimeout(new Promise(() => {}), 5, () => new Error('custom'))).rejects.toThrow('custom')
  })
  it('fetchTextWithTimeout aborts a stalled fetch', async () => {
    const stalled: typeof fetch = (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })
    await expect(fetchTextWithTimeout('/locales/en/translation.json', 10, stalled)).rejects.toBeInstanceOf(TimeoutError)
    const ok: typeof fetch = async () => new Response('{"a":1}', { status: 200 })
    await expect(fetchTextWithTimeout('/x', 10, ok)).resolves.toEqual({ status: 200, data: '{"a":1}' })
  })
})

describe('connectivity', () => {
  it('a lost connection is a network failure; an answer, a timeout or a cancel is not', () => {
    expect(isNetworkFailure(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(true)
    expect(isNetworkFailure(new AxiosError('timeout', 'ECONNABORTED'))).toBe(false)
    expect(isNetworkFailure(new CanceledError())).toBe(false)
    const answered = new AxiosError('x', 'ERR', undefined, undefined, { status: 500, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: {} })
    expect(isNetworkFailure(answered)).toBe(false)
    expect(isNetworkFailure(new Error('x'))).toBe(false)
  })
  it('unreachable clears on the next answer', () => {
    reportNetworkResult(false)
    expect(getConnectivity().unreachable).toBe(true)
    reportNetworkResult(true)
    expect(getConnectivity().unreachable).toBe(false)
  })
})

describe('describeError', () => {
  it('keeps only the name and machine code, never the message', () => {
    const backend = new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, { status: 400, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'TX_INVALID', message: 'secret words here' } })
    expect(describeError(backend)).toEqual({ name: 'AxiosError', code: 'TX_INVALID' })
    expect(describeError(new TypeError('abandon abandon'))).toEqual({ name: 'TypeError', code: undefined })
    expect(describeError('plain string reason')).toEqual({ name: 'string' })
  })
})
