import type { AppErrorInfo } from '@/shared/lib/api-error'
import type { PropsWithChildren } from 'react'
import { useAppSettingsStore } from '@/entities/app-settings'

import { useUserStore } from '@/entities/user'
import { useWalletStore, WalletDataCorruptError } from '@/entities/wallet'
import { referrerIdFromStartParam } from '@/features/social/model/start-param'
import { SplashPage } from '@/pages/(app)/(splash)/SplashPage'
import { track } from '@/shared/lib/analytics'
import { getErrorInfo } from '@/shared/lib/api-error'
import { dismissBootSplash, setBootProgress } from '@/shared/lib/boot-splash'
import { TimeoutError, withTimeout } from '@/shared/lib/net/with-timeout'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { getStartParam, getTelegramUser } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { handleNewRelease } from '@/shared/utils/handleNewRelease'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Startup must finish within this time, or the user gets an error with Retry instead of an endless splash. */
const STARTUP_TIMEOUT_MS = 20_000
// Defaults keep the screen readable if translations failed to load (one cause of a stuck start).
const FALLBACK_TEXT = {
  title: 'Could not start the app',
  timeout: 'Loading is taking too long. Check your connection and try again.',
  failed: 'Something went wrong while loading your data. Try again.',
  noInitData: 'Open the wallet from the Telegram bot. If it is already open, close it and open it again.',
  corrupt: 'Your saved wallet data is damaged, so it cannot be opened. Nothing was deleted. Restore the wallet with your recovery phrase, or contact support with the ID below.',
  retry: 'Try again',
} as const

/** How long to wait for Telegram initData before telling the user to reopen the app. */
const INIT_DATA_TIMEOUT_MS = 5_000

type Status =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error', reason: 'timeout' | 'failed' | 'noInitData' | 'corrupt', error?: AppErrorInfo }

class StartupTimeoutError extends TimeoutError {
  constructor() {
    super('Startup timed out')
    this.name = 'StartupTimeoutError'
  }
}

export function Loaders(props: PropsWithChildren) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<Status>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // 1.x useInitData() -> read once from launch params (they never change in a session).
  const [initData] = useState(() => ({ user: getTelegramUser(), startParam: getStartParam() }))

  const userLoader = useUserStore(store => store.loadUser)
  const walletLoader = useWalletStore(store => store.loadWallets)
  const settingsLoader = useAppSettingsStore(store => store.loadSettings)
  // The user load (which may create the user on the backend) is shared across retries:
  // a Retry after a timeout reuses the pending or finished call instead of starting a
  // second createUser. Cleared only when it fails, so the next Retry tries again.
  const userLoadRef = useRef<Promise<unknown> | null>(null)

  useEffect(() => {
    // Plain web (spec 007): no Telegram user to load. Connected wallets and
    // settings come from localStorage; the backend is called anonymously or
    // with a wallet sign-in session.
    const web = !isTelegramRuntime()
    if (!initData?.user && !web) {
      // Outside Telegram or broken launch params: do not spin forever.
      const timer = setTimeout(() => {
        setStatus({ kind: 'error', reason: 'noInitData' })
        track('app_start_failed', { reason: 'noInitData' })
      }, INIT_DATA_TIMEOUT_MS)
      return () => clearTimeout(timer)
    }

    // Retry sets status back to 'loading' before bumping `attempt`.
    let cancelled = false

    if (!userLoadRef.current && initData.user) {
      // Only legacy referral payloads are referrer ids (not pay_<id>, claim).
      const pending = userLoader(initData.user, referrerIdFromStartParam(initData?.startParam))
      userLoadRef.current = pending
      pending.catch(() => {
        if (userLoadRef.current === pending)
          userLoadRef.current = null
      })
    }

    // This is where your store loaders are located. Each finished step
    // advances the splash ring (0.3 when the bundle runs, 1 when all are done).
    setBootProgress(0.3, true)
    const steps = [
      userLoadRef.current ?? Promise.resolve(),
      walletLoader(),
      settingsLoader(),
      handleNewRelease(),
    ]
    let done = 0
    for (const step of steps) {
      step.then(() => {
        if (!cancelled)
          setBootProgress(0.3 + (0.7 * ++done) / steps.length)
      }, () => {})
    }
    withTimeout(
      Promise.all(steps),
      STARTUP_TIMEOUT_MS,
      () => new StartupTimeoutError(),
    )
      .then(() => {
        if (!cancelled)
          setStatus({ kind: 'ready' })
      })
      .catch((error: unknown) => {
        if (cancelled)
          return
        const timeout = error instanceof StartupTimeoutError
        // Damaged wallet data: Retry would read the same bytes again.
        const reason = timeout ? 'timeout' : error instanceof WalletDataCorruptError ? 'corrupt' : 'failed'
        const info = timeout
          ? { ...getErrorInfo(error), code: 'STARTUP_TIMEOUT' }
          : reason === 'corrupt' ? { ...getErrorInfo(error), code: 'WALLET_DATA_CORRUPT' } : getErrorInfo(error)
        setStatus({ kind: 'error', reason, error: info })
        track('app_start_failed', { reason, code: info.code })
      })

    return () => {
      cancelled = true
    }
  }, [initData, settingsLoader, userLoader, walletLoader, attempt])

  // Startup ended (the app or the error with Retry): the pre-JS splash fades
  // into it. Also covers a Retry that ends while the splash is already gone.
  useEffect(() => {
    if (status.kind !== 'loading')
      dismissBootSplash()
  }, [status.kind])

  if (status.kind === 'loading')
    return <SplashPage />

  if (status.kind === 'error') {
    const retry = () => {
      track('app_start_retry', { reason: status.reason })
      if (status.reason === 'noInitData') {
        window.location.reload()
        return
      }
      setStatus({ kind: 'loading' })
      setAttempt(n => n + 1)
    }

    return (
      <div className="flex-1 flex flex-col justify-center p-4">
        <ErrorState
          title={t('shared.startup.title', { defaultValue: FALLBACK_TEXT.title })}
          description={t(`shared.startup.${status.reason}`, { defaultValue: FALLBACK_TEXT[status.reason] })}
          error={status.error}
          actions={status.reason === 'corrupt'
            ? undefined
            : <Button onClick={retry}>{t('shared.startup.retry', { defaultValue: FALLBACK_TEXT.retry })}</Button>}
        />
      </div>
    )
  }

  return props.children
}
