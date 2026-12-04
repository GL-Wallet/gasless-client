import { MainLayout } from '@/pages/(layouts)/MainLayout'

import { Toaster } from '@/shared/ui/toaster'
import * as Sentry from '@sentry/react'
import { useEffect } from 'react'
import { initTelegramAnalytics } from './_boot/tg-insights'
import { Configs } from './_configs'

import { Loaders } from './_loaders'
import { Providers } from './_providers'
import { Routes } from './_routes'
import './_styles/globals.css'

export function App() {
  // After the first render, fire-and-forget: a blocker that blocks the SDK must
  // never blank the app (it did with a static import).
  useEffect(() => {
    void initTelegramAnalytics(import.meta.env.VITE_TELEGRAM_ANALYTICS_TOKEN)
  }, [])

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
