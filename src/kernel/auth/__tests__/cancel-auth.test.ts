import type { PendingAuth } from '../model/cancel'
import { describe, expect, it, vi } from 'vitest'
import { cancelPendingAuth } from '../model/cancel'
import { AuthCancelledError, ignoreAuthCancel, isAuthCancelled } from '../model/errors'

/** A pending authenticate() exactly as AuthProvider builds it. */
function pendingAuth(returnUrl: string, onCancel?: () => void) {
  let resolveFn!: (passcode: string) => void
  let rejectFn!: (error: Error) => void
  const promise = new Promise<string>((resolve, reject) => {
    resolveFn = resolve
    rejectFn = reject
  })
  const state: PendingAuth = {
    resolve: { current: resolveFn },
    reject: { current: rejectFn },
    config: { current: { redirectTo: '/seed-phrase', onCancel } },
    returnUrl: { current: returnUrl },
    settling: { current: false },
  }
  return { state, promise }
}

describe('cancelPendingAuth (Back on the passcode screen)', () => {
  it('rejects with AuthCancelledError, clears the request and returns to the screen that asked', async () => {
    const onCancel = vi.fn()
    const go = vi.fn()
    const { state, promise } = pendingAuth('/wallet-transfer?step=recipient', onCancel)
    expect(cancelPendingAuth(state, '/passcode-request', go)).toBe(true)
    await expect(promise).rejects.toBeInstanceOf(AuthCancelledError)
    expect(go).toHaveBeenCalledWith('/wallet-transfer?step=recipient')
    expect(onCancel).toHaveBeenCalledTimes(1)
    // onCancel runs before the navigation (it may change what "/" shows).
    expect(onCancel.mock.invocationCallOrder[0]).toBeLessThan(go.mock.invocationCallOrder[0])
    expect(state.resolve.current).toBeUndefined()
    expect(state.reject.current).toBeUndefined()
    expect(state.config.current).toEqual({})
  })

  it('setup asked from the first-run welcome goes back to "/"', async () => {
    const go = vi.fn()
    const { state, promise } = pendingAuth('/')
    expect(cancelPendingAuth(state, '/passcode-setup', go, '/')).toBe(true)
    expect(go).toHaveBeenCalledWith('/')
    await expect(promise).rejects.toSatisfy(isAuthCancelled)
  })

  it('never returns to a passcode screen (it would ask again)', async () => {
    const go = vi.fn()
    const { state, promise } = pendingAuth('/passcode-startup')
    cancelPendingAuth(state, '/passcode-setup', go, '/')
    expect(go).toHaveBeenCalledWith('/')
    await promise.catch(() => {})
  })

  it('the app lock (/passcode-startup) and other screens never cancel', () => {
    const go = vi.fn()
    for (const path of ['/passcode-startup', '/passcode-update', '/', '/wallet-setup']) {
      const { state } = pendingAuth('/')
      expect(cancelPendingAuth(state, path, go)).toBe(false)
      expect(state.resolve.current).toBeDefined()
    }
    expect(go).not.toHaveBeenCalled()
  })

  it('while a success is being saved, Back is swallowed and nothing is cancelled', () => {
    const go = vi.fn()
    const { state } = pendingAuth('/')
    state.settling.current = true
    expect(cancelPendingAuth(state, '/passcode-setup', go)).toBe(true)
    expect(go).not.toHaveBeenCalled()
    expect(state.resolve.current).toBeDefined()
  })

  it('nothing pending (a reload on the screen): Back goes on as usual', () => {
    const go = vi.fn()
    const { state } = pendingAuth('/')
    state.resolve.current = undefined
    state.reject.current = undefined
    expect(cancelPendingAuth(state, '/passcode-request', go)).toBe(false)
    expect(go).not.toHaveBeenCalled()
  })

  it('a second Back after the cancel does nothing more', async () => {
    const go = vi.fn()
    const { state, promise } = pendingAuth('/app-settings')
    cancelPendingAuth(state, '/passcode-request', go)
    expect(cancelPendingAuth(state, '/passcode-request', go)).toBe(false)
    expect(go).toHaveBeenCalledTimes(1)
    await promise.catch(() => {})
  })

  it('a failing onCancel still cancels', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const go = vi.fn()
    const { state, promise } = pendingAuth('/', () => {
      throw new Error('boom')
    })
    expect(cancelPendingAuth(state, '/passcode-setup', go)).toBe(true)
    await expect(promise).rejects.toBeInstanceOf(AuthCancelledError)
  })
})

describe('ignoreAuthCancel', () => {
  it('swallows a cancel, rethrows anything else', () => {
    expect(() => ignoreAuthCancel(new AuthCancelledError())).not.toThrow()
    expect(() => ignoreAuthCancel(new Error('Passcode not saved'))).toThrow('Passcode not saved')
  })
})
