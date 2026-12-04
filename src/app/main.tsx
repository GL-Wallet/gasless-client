/* eslint-disable unicorn/prefer-node-protocol */
/* eslint-disable node/prefer-global/buffer */
/* eslint-disable perfectionist/sort-imports -- the Telegram env mock must be the first import */
// Must stay the first import: mocks the Telegram env before any module reads launch params.
import '@/dev/telegram-env'
import { Buffer } from 'buffer'
import { axiosInstance } from '@/shared/lib/axios'
import { installWebAuthHeader, installWebAuthMock, isWebAuthEnabled } from '@/kernel/web-auth'
import { setRuntimeMode } from '@/shared/lib/runtime'
import { getWallet } from '@/entities/wallet'
import { getInitDataRaw, initTelegram } from '@/shared/lib/telegram'
import { installGlobalErrorHandlers } from '@/shared/lib/global-errors'
import { installChunkReload } from '@/shared/lib/chunks'
import { scrubBreadcrumb, scrubSentryEvent } from '@/shared/lib/pii'
import { TRON_NETWORK } from '@/kernel/tron/config'
import { isStagingBuild } from '@/shared/lib/staging'

import * as Sentry from '@sentry/react'
import { isCancel } from 'axios'
import { createRoot } from 'react-dom/client'

import { App } from './App'
import { TelegramInitFailed } from './TelegramInitFailed'
import '@/shared/lib/i18n'

if (typeof globalThis.Buffer === 'undefined') {
  globalThis.Buffer = Buffer
}

// Testnet builds and staging builds (VITE_STAGING_BADGE set, even on mainnet) never
// report to the production Sentry project.
if (import.meta.env.PROD && TRON_NETWORK === 'mainnet' && !isStagingBuild()) {
  Sentry.init({
    dsn: 'https://1f49a6e04d591834453bd50acf107971@o4509326915141632.ingest.de.sentry.io/4509326917369936',
    integrations: [Sentry.replayIntegration()],
    // No IPs, cookies or request bodies; every event and breadcrumb is scrubbed
    // of seed phrases, keys, initData and signed transactions (shared/lib/pii).
    sendDefaultPii: false,
    beforeSend: event => scrubSentryEvent(event),
    beforeBreadcrumb: crumb => scrubBreadcrumb(crumb),
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
  })

  axiosInstance.interceptors.response.use(
    res => res,
    (error) => {
      // A cancelled request (screen left) is not an error.
      if (!isCancel(error))
        Sentry.captureException(error)
      return Promise.reject(error)
    },
  )
}

// Unhandled rejections / errors -> analytics (kind, name, code only). Sentry has its own.
installGlobalErrorHandlers()
installChunkReload()

if (import.meta.env.DEV) {
  import('@/dev/eruda').then(m => m.maybeLoadEruda())
}

// Telegram SDK (@tma.js/sdk-react 3.x): init + mount native components before
// the first render, so screens can use them right away. Replaces 1.x <SDKProvider>.
const telegramReady = initTelegram()

// Launched from Telegram but the SDK could not start: CloudStorage would fail
// silently, and an existing user would see wallet setup and could save nothing.
// Block instead (1.x threw at load in this case).
const blocked = !telegramReady && !!getInitDataRaw()

// No Telegram launch params: the same app runs as a plain web app (spec 007):
// connected wallets only, data in localStorage, optional wallet sign-in.
setRuntimeMode(telegramReady ? 'telegram' : 'web')
if (!telegramReady) {
  installWebAuthHeader(axiosInstance, () => getWallet()?.address)
  if (import.meta.env.DEV && isWebAuthEnabled() && import.meta.env.VITE_WEB_AUTH_MOCK === '1')
    installWebAuthMock(axiosInstance)
}

// `npm run dev:mock` (spec 017): start the in-page mock API before the first request.
// Both conditions are build-time constants: production builds drop the import.
// If the mock API fails to start, the app must not run without it (it would reach real networks).
const mockReady: Promise<unknown> = import.meta.env.DEV && import.meta.env.MODE === 'mock'
  ? import('@/dev/mock').then(m => m.startMockApi())
  : Promise.resolve()

void mockReady.then(
  () => createRoot(document.getElementById('root')!).render(blocked ? <TelegramInitFailed /> : <App />),
  (error: unknown) => {
    console.error('[mock] Mock API failed to start; the app was not started.', error)
    const overlay = (window as { __GASLESS_DEV_OVERLAY__?: (kind: string, detail: string) => void }).__GASLESS_DEV_OVERLAY__
    overlay?.('runtime', `Mock API failed to start: ${(error as Error)?.stack ?? String(error)}`)
  },
)

// Product analytics (PostHog) starts after the first render, through a dynamic
// import: if a blocker drops the module or posthog, the app keeps running.
// No-op without VITE_POSTHOG_KEY.
void import('@/shared/lib/analytics')
  .then(m => m.initAnalytics())
  .catch((error: unknown) => console.warn('[analytics] Product analytics unavailable; the app runs without it', error))
