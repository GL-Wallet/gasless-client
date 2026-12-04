import type { PropsWithChildren } from 'react'

import { AuthProvider } from '@/kernel/auth'
import { ControlledDialogEmitter } from '@/shared/lib/dialog-promise'
import { queryClient } from '@/shared/lib/react-query'
import { getTelegramPlatform } from '@/shared/lib/telegram-theme'
import { AlertProvider } from '@/shared/ui/alert/Alert'
import { ThemeProvider, useTheme } from '@/shared/ui/theme-provider'
import { QueryClientProvider } from '@tanstack/react-query'
import { SDKProvider } from '@telegram-apps/sdk-react'
import { AppRoot } from '@telegram-apps/telegram-ui'

export function Providers(props: PropsWithChildren) {
  return (
    <SDKProvider>
      <ThemeProvider>
        <TelegramUIRoot>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AlertProvider>{props.children}</AlertProvider>
              <ControlledDialogEmitter />
            </AuthProvider>
          </QueryClientProvider>
        </TelegramUIRoot>
      </ThemeProvider>
    </SDKProvider>
  )
}

const platform = getTelegramPlatform()

/**
 * TGUI root. Appearance and platform are passed explicitly: TGUI's own detection
 * reads window.Telegram.WebApp, which this app does not load (it uses the SDK).
 * Colours come from the --tg-theme-* CSS vars bound in telegram-theme.ts.
 */
function TelegramUIRoot(props: PropsWithChildren) {
  const { theme } = useTheme()
  return (
    <AppRoot appearance={theme} platform={platform} className="flex min-w-0 flex-1 flex-col">
      {props.children}
    </AppRoot>
  )
}
