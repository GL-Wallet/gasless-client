import * as Sentry from '@sentry/react'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'

import { lazy, Suspense, useEffect } from 'react'
import { useLocation } from 'wouter'
import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { LockedWalletsNotice } from '@/features/wallet-switcher'
import { MainLayout } from '@/pages/(layouts)/MainLayout'
import { ROUTES } from '@/shared/constants/routes'
import { PageLoader } from '@/shared/ui/page-loader'
import { Toaster } from '@/shared/ui/toaster'
import { OfflineBanner } from '@/widgets/offline-banner'
import { SessionExpired } from '@/widgets/session-expired'
import { isTabRoot, TabBar } from '@/widgets/tab-bar'
import { initTelegramAnalytics } from './_boot/tg-insights'
import { Configs } from './_configs'
import { Loaders } from './_loaders'

import { Providers } from './_providers'
import { Routes } from './_routes'
import { CrashFallback } from './CrashFallback'
import './_styles/globals.css'

/**
 * The tab bar lives OUTSIDE the route boundary. Inside a page it was unmounted by
 * the Suspense fallback on every cold route (route splitting, 2026-12-05): the bar
 * vanished and MainLayout's bottom padding collapsed for the length of the chunk
 * load. Here it stays mounted across route suspensions and unmounts only when the
 * location leaves a tab root — the same visibility the four tab pages had.
 */
function TabBarHost() {
  const [pathname] = useLocation()
  const wallet = useWallet()
  const isNewest = useAppSettingsStore(store => store.isNewest)
  const tabRoot = isTabRoot(pathname)
  // Referral renders for a signed-in Telegram user without a wallet; the other
  // three tab pages are gated by withWallet, so the bar goes with the wallet.
  if (!tabRoot || isNewest || (!wallet && pathname !== ROUTES.REFERRAL))
    return null
  return <TabBar />
}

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
                  <TabBarHost />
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
    </MainLayout>
  )
}
