/* eslint-disable ts/ban-ts-comment */
import type { PropsWithChildren } from 'react'
import type { AuthParams, AuthPromiseCallback } from '../model/types'
import { ROUTES } from '@/shared/constants/routes'

import { useEffectOnce } from '@/shared/hooks/useEffectOnce'
import { md5 } from 'js-md5'

import { useCallback, useMemo, useRef } from 'react'
import { navigate } from 'wouter/use-browser-location'
import { authContext } from '../model/auth-context'
import { useAuthStore } from '../model/store'
import { readStoredPasscode } from '../utils/readStoredPasscode'
import { saveHashedPasscodeToStorage } from '../utils/savePasscodeHash'

const actions = ['setup', 'startup', 'required', 'update'].map(
  action => `/passcode-${action}`,
)

export function AuthProvider({ children }: PropsWithChildren) {
  const setAuthStore = useAuthStore(store => store.set)

  const { passcode, passcodeHash, requiresSetup, isAuthenticated, resetStore }
    = useAuthStore(store => ({
      passcode: store.passcode,
      passcodeHash: store.hashedPasscode,
      requiresSetup: store.requiresSetup,
      isAuthenticated: store.isAuthenticated,
      resetStore: store.resetStore,
    }))

  const authPromiseRef = useRef<AuthPromiseCallback>()
  const authConfigRef = useRef<AuthParams>({})
  const returnPathRef = useRef<string>(location.pathname)

  const authenticate = useCallback(
    ({ actionType = 'request', redirectTo }: AuthParams = {}) => {
      const targetPath = `/passcode-${requiresSetup ? 'setup' : actionType}`

      returnPathRef.current = location.pathname
      authConfigRef.current = { redirectTo }

      navigate(targetPath, { replace: true })

      return new Promise<string>((resolve) => {
        authPromiseRef.current = resolve
      })
    },
    [requiresSetup],
  )

  const handlePasscodeSuccess = useCallback(
    (enteredPasscode: string) => {
      saveHashedPasscodeToStorage(enteredPasscode)

      try {
        setAuthStore({
          requiresSetup: false,
          isAuthenticated: true,
          passcode: enteredPasscode,
          // Keep the in-memory hash in step with storage, or a freshly set
          // passcode is rejected by the request/startup screens until reload.
          hashedPasscode: md5(enteredPasscode),
        })

        navigate(
          authConfigRef.current?.redirectTo
          ?? (actions.includes(returnPathRef.current)
            ? ROUTES.HOME
            : returnPathRef.current),
          { replace: true },
        )
        authPromiseRef.current?.(enteredPasscode)
      }
      catch (error) {
        console.error('Error saving passcode:', error)
      }
    },
    [setAuthStore],
  )

  const initializePasscode = useCallback(async () => {
    const stored = await readStoredPasscode()
    if (stored.state === 'found')
      setAuthStore({ hashedPasscode: stored.hash, requiresSetup: false })
    else if (stored.state === 'none')
      setAuthStore({ requiresSetup: true })
    // Unreadable: never offer passcode setup, which would overwrite a hash that
    // may exist. Passcode checks fail until the next launch reads it.
    else
      setAuthStore({ requiresSetup: false, hashedPasscode: null })
  }, [setAuthStore])

  useEffectOnce(initializePasscode)

  const value = useMemo(
    () => ({
      authenticate,
      resetAuth: resetStore,
      passcode,
      authenticated: isAuthenticated,
      _passcodeHash: passcodeHash,
      _onPasscodeSuccess: handlePasscodeSuccess,
    }),
    [
      authenticate,
      resetStore,
      passcode,
      isAuthenticated,
      passcodeHash,
      handlePasscodeSuccess,
    ],
  )

  // @ts-expect-error
  return <authContext.Provider value={value}>{children}</authContext.Provider>
}
