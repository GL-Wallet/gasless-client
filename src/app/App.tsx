import { LockedWalletsNotice } from '@/features/wallet-switcher'
import { MainLayout } from '@/pages/(layouts)/MainLayout'

import { PageLoader } from '@/shared/ui/page-loader'
import { StagingBadge } from '@/shared/ui/staging-badge'
import { Toaster } from '@/shared/ui/toaster'
import { OfflineBanner } from '@/widgets/offline-banner'
import { SessionExpired } from '@/widgets/session-expired'
import * as Sentry from '@sentry/react'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect } from 'react'
import { initTelegramAnalytics } from './_boot/tg-insights'
import { Configs } from './_configs'
import { Loaders } from './_loaders'

import { Providers } from './_providers'
import { Routes } from './_routes'
import { CrashFallback } from './CrashFallback'
import './_styles/globals.css'

// Dev only: the visual-direction showcase (spec 011). It runs without the backend, so it
// is mounted before the startup loaders. DEV is a build-time constant: production builds
// drop the route and its chunk (the sticker gallery).
const VISUAL_SHOWCASE_PATH = '/__visual'
const VisualShowcasePage = import.meta.env.DEV
  ? lazy(() => import('@/pages/(dev)/visual/VisualShowcasePage').then(m => ({ default: m.VisualShowcasePage })))
  : null

export function App() {
  // After the first render, fire-and-forget: a blocker that blocks the SDK must
  // never blank the app (it did with a static import).
  useEffect(() => {
    void initTelegramAnalytics(import.meta.env.VITE_TELEGRAM_ANALYTICS_TOKEN)
  }, [])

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
      {/* The crash fallback, offline pill and session-expired screen live outside
          Providers (they must show when the app tree cannot), so they get their own
          motion features: without them every sticker stays at its initial opacity 0. */}
      <MotionConfig reducedMotion="never">
        <LazyMotion features={domAnimation}>
          <Sentry.ErrorBoundary fallback={({ eventId }) => <CrashFallback eventId={eventId} />}>
            <Providers>
              <Configs>
                <Loaders>
                  <Routes />
                  <LockedWalletsNotice />
                </Loaders>
              </Configs>
            </Providers>
          </Sentry.ErrorBoundary>
          <OfflineBanner />
          <SessionExpired />
        </LazyMotion>
      </MotionConfig>
      <Toaster />
      <StagingBadge />
    </MainLayout>
  )
}
