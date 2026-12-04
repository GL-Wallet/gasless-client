/* eslint-disable unicorn/prefer-node-protocol */
/* eslint-disable node/prefer-global/buffer */
/* eslint-disable perfectionist/sort-imports -- the Telegram env mock must be the first import */
// Must stay the first import: mocks the Telegram env before any module reads launch params.
import '@/dev/telegram-env'
import { Buffer } from 'buffer'
import { axiosInstance } from '@/shared/lib/axios'
import { initTelegram } from '@/shared/lib/telegram'

import * as Sentry from '@sentry/react'
import { createRoot } from 'react-dom/client'

import { App } from './App'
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
initTelegram()

createRoot(document.getElementById('root')!).render(<App />)
