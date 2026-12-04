import type { AppearanceStore } from '@/shared/ui/theme-provider'

import type { PropsWithChildren } from 'react'
import { AuthProvider } from '@/kernel/auth'
import { cloudStorageService } from '@/kernel/cloud-storage'
import { APPEARANCE_CLOUD_KEY } from '@/shared/lib/appearance'
import { ControlledDialogEmitter } from '@/shared/lib/dialog-promise'
import { supportsViewTransitions } from '@/shared/lib/motion'
import { queryClient } from '@/shared/lib/react-query'
import { getTguiPlatform } from '@/shared/lib/telegram'
import { AlertProvider } from '@/shared/ui/alert/Alert'
import { BottomActions } from '@/shared/ui/bottom-actions'
import { ThemeProvider, useTheme } from '@/shared/ui/theme-provider'
import { QueryClientProvider } from '@tanstack/react-query'
import { AppRoot } from '@telegram-apps/telegram-ui'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { AnalyticsBridge } from './EventsBridge'

// Without the View Transitions API the coin morph (keep-list M1) falls back to a
// motion `layoutId` shared element, which needs the layout features (domMax),
// loaded on demand only there.
const motionFeatures = supportsViewTransitions()
  ? domAnimation
  : () => import('motion/react').then(m => m.domMax)

// The Appearance choice in CloudStorage (Telegram) or localStorage (plain web).
const appearanceStore: AppearanceStore = {
  load: () => cloudStorageService.get<string>(APPEARANCE_CLOUD_KEY),
  save: choice => cloudStorageService.set(APPEARANCE_CLOUD_KEY, choice),
}

// The 1.x <SDKProvider> is gone: the SDK is initialized in main.tsx (initTelegram).
export function Providers(props: PropsWithChildren) {
  return (
    <ThemeProvider store={appearanceStore}>
      {/* Motion (spec 005): always on, the OS reduce-motion setting is ignored (KEEP-LIST M11);
          `m` components load only the DOM animation features. */}
      <MotionConfig reducedMotion="never">
        <LazyMotion features={motionFeatures}>
          <TelegramUIRoot>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <AlertProvider>{props.children}</AlertProvider>
                <ControlledDialogEmitter />
                <BottomActions />
                <AnalyticsBridge />
              </AuthProvider>
            </QueryClientProvider>
          </TelegramUIRoot>
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  )
}

const platform = getTguiPlatform()

/**
 * TGUI root. Appearance and platform are passed explicitly: TGUI's own detection
 * reads window.Telegram.WebApp, which this app does not load (it uses the SDK).
 * Colours come from the --tg-theme-* CSS vars bound by initTelegram().
 */
function TelegramUIRoot(props: PropsWithChildren) {
  const { theme } = useTheme()
  return (
    <AppRoot appearance={theme} platform={platform} className="flex min-w-0 flex-1 flex-col">
      {props.children}
    </AppRoot>
  )
}
