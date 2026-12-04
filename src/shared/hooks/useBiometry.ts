import { biometry } from '@/shared/lib/telegram'
import { useCallback, useEffect, useState } from 'react'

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

  const authenticate = useCallback(async ({ reason }: Options = {}) => {
    try {
      if (!(await ensureMounted()))
        return null
      const { status, token } = await biometry.authenticate({ reason })
      return status === 'authorized' ? (token ?? null) : null
    }
    catch {
      return null
    }
  }, [])

  const updateToken = useCallback(async (token: string | null) => {
    try {
      if (!(await ensureMounted()))
        return null
      const status = await biometry.updateToken({ token })
      return status === 'updated' || status === 'removed'
    }
    catch {
      return null
    }
  }, [])

  // 1.x also returned an unused `cleanup`; the shared mount needs none.
  return { isEnabled, isAvailable, type, requestAccess, authenticate, updateToken }
}
