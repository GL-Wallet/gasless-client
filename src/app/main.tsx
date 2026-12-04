/* eslint-disable unicorn/prefer-node-protocol */
/* eslint-disable node/prefer-global/buffer */
/* eslint-disable perfectionist/sort-imports -- the Telegram env mock must be the first import */
// Must stay the first import: mocks the Telegram env before any module reads launch params.
import '@/dev/telegram-env'
import { Buffer } from 'buffer'
import { initAnalytics } from '@/shared/lib/analytics'
import { axiosInstance } from '@/shared/lib/axios'
import { installWebAuthHeader, installWebAuthMock, isWebAuthEnabled } from '@/kernel/web-auth'
import { setRuntimeMode } from '@/shared/lib/runtime'
import { getWallet } from '@/entities/wallet'
import { getInitDataRaw, initTelegram } from '@/shared/lib/telegram'

import * as Sentry from '@sentry/react'
import { createRoot } from 'react-dom/client'

import { App } from './App'
import { TelegramInitFailed } from './TelegramInitFailed'
import '@/shared/lib/i18n'

if (typeof globalThis.Buffer === 'undefined') {
  globalThis.Buffer = Buffer
}

if (import.meta.env.PROD) {
  Sentry.init({
    dsn: 'https://1f49a6e04d591834453bd50acf107971@o4509326915141632.ingest.de.sentry.io/4509326917369936',
    integrations: [Sentry.replayIntegration()],
    sendDefaultPii: true,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
  })

  axiosInstance.interceptors.response.use(
    res => res,
    (error) => {
      Sentry.captureException(error)
      return Promise.reject(error)
    },
  )
}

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

createRoot(document.getElementById('root')!).render(blocked ? <TelegramInitFailed /> : <App />)

// PostHog loads lazily after first render; no-op without VITE_POSTHOG_KEY.
initAnalytics()
