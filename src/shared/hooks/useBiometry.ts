import { useCallback, useEffect, useState } from 'react'
import { biometry } from '@/shared/lib/telegram'

interface Options {
  reason?: string
}

// Biometry mounts on first use (it asks the client for biometry info). Shared,
// so screens that use the hook at the same time do not mount twice.
let mounting: Promise<boolean> | undefined

function ensureMounted(): Promise<boolean> {
  if (biometry.isMounted())
    return Promise.resolve(true)
  if (!biometry.isSupported())
    return Promise.resolve(false)
  mounting ??= Promise.resolve(biometry.mount({ timeout: 5000 }))
    .then(() => true)
    .catch(() => {
      mounting = undefined
      return false
    })
  return mounting
}

/**
 * Every way a biometric prompt can end. `empty`: the person was recognised but
 * this device holds no token (biometry was turned on on another device, or the
 * token was removed). The token is the passcode: never log it.
 */
export type BiometryResult
  = | { kind: 'token', token: string }
    | { kind: 'empty' }
    | { kind: 'failed' }
    | { kind: 'unavailable' }

// One prompt at a time, app-wide: a second request (a double mount, a tap on
// the biometric key while the auto prompt is open) shares the open one instead
// of prompting again (a second prompt could cancel the first).
let authInFlight: Promise<BiometryResult> | undefined
const AUTH_TIMEOUT_MS = 60_000

/** Whether this device holds a biometric token (false when unknown). */
export async function biometryTokenSaved(): Promise<boolean> {
  try {
    return (await ensureMounted()) && !!biometry.state().tokenSaved
  }
  catch {
    return false
  }
}

export function authenticateBiometry({ reason }: Options = {}): Promise<BiometryResult> {
  authInFlight ??= (async (): Promise<BiometryResult> => {
    try {
      if (!(await ensureMounted()) || !biometry.isAvailable() || !biometry.state().accessGranted)
        return { kind: 'unavailable' }
      // A client that never answers must not hold every later request.
      const { status, token } = await Promise.race([
        biometry.authenticate({ reason }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Biometry timed out')), AUTH_TIMEOUT_MS)),
      ])
      if (status !== 'authorized')
        return { kind: 'failed' }
      return token ? { kind: 'token', token } : { kind: 'empty' }
    }
    catch {
      return { kind: 'unavailable' }
    }
  })().finally(() => {
    authInFlight = undefined
  })
  return authInFlight
}

/** Saves (a string) or removes (null) the token: true when done, null on any failure. */
export async function updateBiometryToken(token: string | null): Promise<boolean | null> {
  try {
    if (!(await ensureMounted()))
      return null
    const status = await biometry.updateToken({ token: token ?? '' })
    return status === 'updated' || status === 'removed'
  }
  catch {
    return null
  }
}

/** Test hook: forget a shared prompt or mount between tests. */
export function _resetBiometryForTests() {
  authInFlight = undefined
  mounting = undefined
}

/**
 * Same contract as the 1.x hook (initBiometryManager):
 * - requestAccess -> boolean | null
 * - authenticate  -> the stored token (the passcode) | null
 * - updateToken   -> true when saved/removed | null
 * Every failure (unsupported, unavailable, denied, timeout) resolves null.
 */
export function useBiometry() {
  const [isEnabled, setIsEnabled] = useState(false)
  // Undefined until known: the device has biometrics the client can use.
  const [isAvailable, setIsAvailable] = useState<boolean | undefined>(undefined)
  // 'face' | 'finger' | 'unknown': picks "Face ID" or "fingerprint" in copy.
  const [type, setType] = useState<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    ensureMounted().then((ok) => {
      if (cancelled)
        return
      setIsAvailable(ok && !!biometry.isAvailable())
      if (ok)
        setType(biometry.state().type)
      if (ok && biometry.state().accessGranted)
        setIsEnabled(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const requestAccess = useCallback(async ({ reason }: Options = {}) => {
    try {
      if (!(await ensureMounted()))
        return null
      return await biometry.requestAccess({ reason })
    }
    catch {
      return null
    }
  }, [])

  const authenticate = useCallback(async (options: Options = {}) => {
    const result = await authenticateBiometry(options)
    return result.kind === 'token' ? result.token : null
  }, [])

  const updateToken = useCallback((token: string | null) => updateBiometryToken(token), [])

  // 1.x also returned an unused `cleanup`; the shared mount needs none.
  return { isEnabled, isAvailable, type, requestAccess, authenticate, updateToken }
}
