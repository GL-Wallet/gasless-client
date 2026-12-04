import axios, { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'
import { isSessionExpired, isSessionExpiredError, resetSessionExpired, watchSession } from '../session'

function httpError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('x', 'ERR', config, null, { status, statusText: '', headers: {}, config, data })
}

afterEach(resetSessionExpired)

describe('session expiry (initData older than 24 h)', () => {
  it('a 403 UNAUTHORIZED or a code-less 401/403 means the session expired', () => {
    expect(isSessionExpiredError(httpError(403, { code: 'UNAUTHORIZED', outcome: 'NOT_SENT' }))).toBe(true)
    expect(isSessionExpiredError(httpError(401, { message: 'Unauthorized' }))).toBe(true)
    expect(isSessionExpiredError(httpError(403, { code: 'NOT_FOUND' }))).toBe(false)
    expect(isSessionExpiredError(httpError(503, { code: 'SERVICE_UNAVAILABLE' }))).toBe(false)
    expect(isSessionExpiredError(new Error('offline'))).toBe(false)
  })

  it('after the first 403 no further request leaves the app', async () => {
    let sent = 0
    const instance = axios.create({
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
