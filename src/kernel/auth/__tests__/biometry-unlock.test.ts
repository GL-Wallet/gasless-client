/**
 * Owner bug (iPhone): "Face ID succeeds and the app stays on the passcode
 * screen". Every biometric outcome must unlock or show something; a result
 * that lands before the stored hash is read waits for it; one prompt at a time.
 */
import { md5 } from 'js-md5'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => ({
  mounted: true,
  available: true,
  granted: true,
  authenticate: vi.fn(),
  updateToken: vi.fn(),
}))
vi.mock('@/shared/lib/telegram', () => ({
  biometry: {
    isMounted: () => sdk.mounted,
    isSupported: () => true,
    isAvailable: () => sdk.available,
    mount: async () => {},
    state: () => ({ accessGranted: sdk.granted, type: 'face' }),
    authenticate: sdk.authenticate,
    updateToken: sdk.updateToken,
  },
}))

const { biometryOutcome, waitForPasscodeRead } = await import('../model/biometryUnlock')
const { useAuthStore } = await import('../model/store')
const { authenticateBiometry, updateBiometryToken, _resetBiometryForTests } = await import('@/shared/hooks/useBiometry')

const PIN = '111111'
const HASH = md5(PIN)

beforeEach(() => {
  _resetBiometryForTests()
  sdk.authenticate.mockReset()
  sdk.updateToken.mockReset()
  sdk.available = true
  sdk.granted = true
  useAuthStore.getState().resetStore()
})

describe('biometryOutcome', () => {
  it('the token is the app passcode: unlock', () => {
    expect(biometryOutcome({ kind: 'token', token: PIN }, 'found', HASH)).toBe('unlock')
  })
  it('a stale token (an older passcode or another device): re-enroll, never unlock', () => {
    expect(biometryOutcome({ kind: 'token', token: '222222' }, 'found', HASH)).toBe('reenroll')
  })
  it('recognised but no token on this device: re-enroll', () => {
    expect(biometryOutcome({ kind: 'empty' }, 'found', HASH)).toBe('reenroll')
  })
  it('cancelled or not recognised: failed', () => {
    expect(biometryOutcome({ kind: 'failed' }, 'found', HASH)).toBe('failed')
  })
  it('no biometry or no answer: unavailable', () => {
    expect(biometryOutcome({ kind: 'unavailable' }, 'found', HASH)).toBe('unavailable')
  })
  it('the hash could not be read: unverifiable (never judged stale, never unlocks)', () => {
    expect(biometryOutcome({ kind: 'token', token: PIN }, 'unreadable', null)).toBe('unverifiable')
    expect(biometryOutcome({ kind: 'token', token: PIN }, 'pending', null)).toBe('unverifiable')
  })
})

describe('waitForPasscodeRead (Face ID answered before the hash was read)', () => {
  it('waits while the read is pending, then gives the stored hash', async () => {
    let done = false
    const waiting = waitForPasscodeRead().then((r) => {
      done = true
      return r
    })
    await Promise.resolve()
    expect(done).toBe(false)
    useAuthStore.getState().set({ passcodeRead: 'found', hashedPasscode: HASH })
    const r = await waiting
    expect(r).toEqual({ read: 'found', hash: HASH })
    // So the token that arrived early unlocks.
    expect(biometryOutcome({ kind: 'token', token: PIN }, r.read, r.hash)).toBe('unlock')
  })
  it('the read already ended: answers at once', async () => {
    useAuthStore.getState().set({ passcodeRead: 'found', hashedPasscode: HASH })
    await expect(waitForPasscodeRead()).resolves.toEqual({ read: 'found', hash: HASH })
  })
})

describe('authenticateBiometry', () => {
  it('one prompt at a time: a second request (double mount) shares the open one', async () => {
    let answer!: (v: unknown) => void
    sdk.authenticate.mockReturnValue(new Promise((r) => {
      answer = r
    }))
    const a = authenticateBiometry()
    const b = authenticateBiometry()
    await vi.waitFor(() => expect(sdk.authenticate).toHaveBeenCalledTimes(1))
    answer({ status: 'authorized', token: PIN })
    await expect(a).resolves.toEqual({ kind: 'token', token: PIN })
    await expect(b).resolves.toEqual({ kind: 'token', token: PIN })
    expect(sdk.authenticate).toHaveBeenCalledTimes(1)
    // Settled: the next request prompts again.
    sdk.authenticate.mockResolvedValue({ status: 'failed' })
    await expect(authenticateBiometry()).resolves.toEqual({ kind: 'failed' })
    expect(sdk.authenticate).toHaveBeenCalledTimes(2)
  })
  it('authorized with an empty token: empty (not a passcode)', async () => {
    sdk.authenticate.mockResolvedValue({ status: 'authorized', token: '' })
    await expect(authenticateBiometry()).resolves.toEqual({ kind: 'empty' })
    sdk.authenticate.mockResolvedValue({ status: 'authorized' })
    await expect(authenticateBiometry()).resolves.toEqual({ kind: 'empty' })
  })
  it('cancelled: failed; an SDK error or no access: unavailable', async () => {
    sdk.authenticate.mockResolvedValue({ status: 'failed' })
    await expect(authenticateBiometry()).resolves.toEqual({ kind: 'failed' })
    sdk.authenticate.mockRejectedValue(new Error('timeout'))
    await expect(authenticateBiometry()).resolves.toEqual({ kind: 'unavailable' })
    sdk.granted = false
    await expect(authenticateBiometry()).resolves.toEqual({ kind: 'unavailable' })
  })
  it('updateBiometryToken: true only when saved', async () => {
    sdk.updateToken.mockResolvedValue('updated')
    await expect(updateBiometryToken(PIN)).resolves.toBe(true)
    expect(sdk.updateToken).toHaveBeenCalledWith({ token: PIN })
    sdk.updateToken.mockResolvedValue('failed')
    await expect(updateBiometryToken(PIN)).resolves.toBe(false)
    sdk.updateToken.mockRejectedValue(new Error('x'))
    await expect(updateBiometryToken(PIN)).resolves.toBe(null)
  })
})
