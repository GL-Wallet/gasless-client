/* eslint-disable ts/ban-ts-comment */
import type { PropsWithChildren } from 'react'
import type { AuthParams, AuthPromiseCallback } from '../model/types'
import { md5 } from 'js-md5'

import { useCallback, useEffect, useMemo, useRef } from 'react'
import toast from 'react-hot-toast'
import { navigate } from 'wouter/use-browser-location'

import { ROUTES } from '@/shared/constants/routes'
import { useEffectOnce } from '@/shared/hooks/useEffectOnce'
import i18n from '@/shared/lib/i18n'
import { setBackInterceptor } from '@/shared/lib/nav-stack'
import { authContext } from '../model/auth-context'
import { cancelPendingAuth } from '../model/cancel'
import { AuthCancelledError } from '../model/errors'
import { passcodeAction, successWritesHash } from '../model/policy'
import { useAuthStore } from '../model/store'
import { readStoredPasscode } from '../utils/readStoredPasscode'
import { writePasscodeHashStrict } from '../utils/savePasscodeHash'

const actions = ['setup', 'startup', 'required', 'update'].map(
  action => `/passcode-${action}`,
)

export function AuthProvider({ children }: PropsWithChildren) {
  const setAuthStore = useAuthStore(store => store.set)

  const { passcode, passcodeHash, isAuthenticated, resetStore }
    = useAuthStore(store => ({
      passcode: store.passcode,
      passcodeHash: store.hashedPasscode,
      isAuthenticated: store.isAuthenticated,
      resetStore: store.resetStore,
    }))

  const authPromiseRef = useRef<AuthPromiseCallback>()
  const authRejectRef = useRef<(error: Error) => void>()
  const authConfigRef = useRef<AuthParams>({})
  const returnPathRef = useRef<string>(location.pathname)
  // The full URL (with ?step=…) of the screen that asked: Back returns to it.
  const returnUrlRef = useRef<string>(location.pathname + location.search)
  // A success is being saved: Back must not cancel it half-way.
  const settlingRef = useRef(false)
  // The last request was cancelled with Back: a late success from the
  // leaving screen is ignored (until the next authenticate()).
  const cancelledRef = useRef(false)

  // Settles once the first stored-passcode read ended (found, none or unreadable).
  const firstRead = useRef<{ promise: Promise<void>, resolve: () => void }>()
  if (!firstRead.current) {
    let resolve!: () => void
    const promise = new Promise<void>((r) => {
      resolve = r
    })
    firstRead.current = { promise, resolve }
  }

  const authenticate = useCallback(
    ({ actionType = 'request', redirectTo, onCancel }: AuthParams = {}) => {
      const read = useAuthStore.getState().passcodeRead
      // One app passcode: setup only when none exists (see passcodeAction).
      const targetPath = `/passcode-${passcodeAction(read, actionType)}`

      cancelledRef.current = false
      returnPathRef.current = location.pathname
      returnUrlRef.current = location.pathname + location.search
      authConfigRef.current = { redirectTo, onCancel }

      navigate(targetPath, { replace: true })

      return new Promise<string>((resolve, reject) => {
        authPromiseRef.current = resolve
        authRejectRef.current = reject
        // Asked before the read ended: the unlock screen waits (pad disabled);
        // a user with no passcode at all moves on to setup once it is known.
        if (read === 'pending') {
          void firstRead.current!.promise.then(() => {
            if (authPromiseRef.current === resolve && useAuthStore.getState().passcodeRead === 'none' && location.pathname === targetPath)
              navigate('/passcode-setup', { replace: true })
          })
        }
      })
    },
    [],
  )

  const settle = useCallback(
    async (enteredPasscode: string, pending: AuthPromiseCallback | undefined, rejectStale: ((error: Error) => void) | undefined) => {
      // Setup writes a new hash. Never over an existing one (the phrase is
      // encrypted under it): read again, strictly, right before writing.
      const writesHash = successWritesHash(location.pathname)
      if (writesHash) {
        const existing = await readStoredPasscode()
        if (existing.state !== 'none') {
          setAuthStore(existing.state === 'found'
            ? { passcodeRead: 'found', requiresSetup: false, hashedPasscode: existing.hash }
            : { passcodeRead: 'unreadable', requiresSetup: false, hashedPasscode: null })
          toast(i18n.t('auth.setup.exists', 'This account already has a passcode. Enter it to continue.'))
          navigate('/passcode-request', { replace: true })
          return
        }
      }
      if (writesHash) {
        // Strict: a wallet must never be encrypted with a passcode whose hash
        // is not stored (the next launch would offer setup again).
        try {
          await writePasscodeHashStrict(enteredPasscode)
        }
        catch {
          toast.error(i18n.t('auth.setup.saveFailed', 'Couldn’t save the passcode. Nothing was created. Try again.'))
          navigate(returnPathRef.current && !actions.includes(returnPathRef.current) ? returnPathRef.current : ROUTES.HOME, { replace: true })
          // The caller stops (its buttons work again); nothing was encrypted.
          const reject = authRejectRef.current
          authPromiseRef.current = undefined
          authRejectRef.current = undefined
          authConfigRef.current = {}
          reject?.(new Error('Passcode not saved'))
          return
        }
        // Stored: memory follows at once, whatever happens to the request.
        setAuthStore({ requiresSetup: false, passcodeRead: 'found', hashedPasscode: md5(enteredPasscode) })
      }
      // A newer authenticate() took over while this one was saving: the old
      // caller stops (nothing of it is encrypted), the new one carries on.
      if (authPromiseRef.current !== pending) {
        rejectStale?.(new AuthCancelledError())
        return
      }

      try {
        setAuthStore({
          requiresSetup: false,
          passcodeRead: 'found',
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
        authPromiseRef.current = undefined
        authRejectRef.current = undefined
        pending?.(enteredPasscode)
      }
      catch (error) {
        console.error('Error saving passcode:', error)
      }
    },
    [setAuthStore],
  )

  const handlePasscodeSuccess = useCallback(
    async (enteredPasscode: string) => {
      // Back already cancelled this screen (it navigated away): a late call
      // from the leaving screen writes nothing. Only after a cancel: the
      // passcode change calls in after its own long save, wherever it is.
      if (cancelledRef.current && !location.pathname.startsWith('/passcode-'))
        return
      settlingRef.current = true
      try {
        await settle(enteredPasscode, authPromiseRef.current, authRejectRef.current)
      }
      finally {
        settlingRef.current = false
      }
    },
    [settle],
  )

  // Back on the setup / request screen (model/cancel.ts): writes nothing.
  const cancelAuth = useCallback(() => {
    const pending = authPromiseRef.current
    const handled = cancelPendingAuth(
      { resolve: authPromiseRef, reject: authRejectRef, config: authConfigRef, returnUrl: returnUrlRef, settling: settlingRef },
      location.pathname,
      to => navigate(to, { replace: true }),
      ROUTES.HOME,
    )
    if (handled && pending && !authPromiseRef.current)
      cancelledRef.current = true
    return handled
  }, [])

  useEffect(() => setBackInterceptor(cancelAuth), [cancelAuth])

  const initializePasscode = useCallback(async () => {
    const stored = await readStoredPasscode()
    if (stored.state === 'found')
      setAuthStore({ hashedPasscode: stored.hash, requiresSetup: false, passcodeRead: 'found' })
    else if (stored.state === 'none')
      setAuthStore({ requiresSetup: true, passcodeRead: 'none' })
    // Unreadable: never offer passcode setup, which would overwrite a hash that
    // may exist. The unlock screen offers Retry (retryPasscodeRead).
    else
      setAuthStore({ requiresSetup: false, hashedPasscode: null, passcodeRead: 'unreadable' })
    firstRead.current!.resolve()
  }, [setAuthStore])

  const retryPasscodeRead = useCallback(async () => {
    setAuthStore({ passcodeRead: 'pending' })
    await initializePasscode()
  }, [initializePasscode, setAuthStore])

  useEffectOnce(initializePasscode)

  const value = useMemo(
    () => ({
      authenticate,
      resetAuth: resetStore,
      passcode,
      authenticated: isAuthenticated,
      _passcodeHash: passcodeHash,
      _onPasscodeSuccess: handlePasscodeSuccess,
      _retryPasscodeRead: retryPasscodeRead,
      _cancelAuth: cancelAuth,
    }),
    [
      authenticate,
      resetStore,
      passcode,
      isAuthenticated,
      passcodeHash,
      handlePasscodeSuccess,
      retryPasscodeRead,
      cancelAuth,
    ],
  )

  // @ts-expect-error
  return <authContext.Provider value={value}>{children}</authContext.Provider>
}
