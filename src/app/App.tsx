import { MainLayout } from '@/pages/(layouts)/MainLayout'

import { PageLoader } from '@/shared/ui/page-loader'
import { Toaster } from '@/shared/ui/toaster'
import * as Sentry from '@sentry/react'
import TelegramAnalytics from '@telegram-apps/analytics'
import { lazy, Suspense } from 'react'
import { Configs } from './_configs'

import { Loaders } from './_loaders'
import { Providers } from './_providers'
import { Routes } from './_routes'
import './_styles/globals.css'

// Skip when no token (local browser mode): init throws "Token is not provided".
// Never let analytics take the app down (old clients): a throw here would blank the screen.
if (import.meta.env.VITE_TELEGRAM_ANALYTICS_TOKEN) {
  try {
    TelegramAnalytics.init({
      token: import.meta.env.VITE_TELEGRAM_ANALYTICS_TOKEN,
      appName: 'gasless_wallet',
    })
  }
  catch (error) {
    console.warn('[analytics] Telegram Analytics init failed', error)
  }
}

// Dev only: the visual-direction showcase (spec 011). It runs without the backend, so it
// is mounted before the startup loaders. DEV is a build-time constant: production builds
// drop the route and its chunk (FF components, Lottie, Inter).
const VISUAL_SHOWCASE_PATH = '/__visual'
const VisualShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/pages/(dev)/visual/VisualShowcasePage').then(m => ({ default: m.VisualShowcasePage })))
  : null

export function App() {
  if (VisualShowcasePage && window.location.pathname === VISUAL_SHOWCASE_PATH) {
    return (
      <MainLayout>
        <Suspense fallback={<PageLoader />}>
          <VisualShowcasePage />
        </Suspense>
      </MainLayout>
    )
  }

  return (
    <MainLayout>
      <Sentry.ErrorBoundary fallback={<p>An error has occurred</p>}>
        <Providers>
          <Configs>
            <Loaders>
              <Routes />
            </Loaders>
          </Configs>
        </Providers>
      </Sentry.ErrorBoundary>
      <Toaster />
    </MainLayout>
  )
}
