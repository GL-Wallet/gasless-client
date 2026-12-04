import type { PropsWithChildren } from 'react'

import { AuthProvider } from '@/kernel/auth'
import { ControlledDialogEmitter } from '@/shared/lib/dialog-promise'
import { queryClient } from '@/shared/lib/react-query'
import { AlertProvider } from '@/shared/ui/alert/Alert'
import { ThemeProvider } from '@/shared/ui/theme-provider'
import { QueryClientProvider } from '@tanstack/react-query'
import { AnalyticsBridge } from './AnalyticsBridge'

// The 1.x <SDKProvider> is gone: the SDK is initialized in main.tsx (initTelegram).
export function Providers(props: PropsWithChildren) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AlertProvider>{props.children}</AlertProvider>
          <ControlledDialogEmitter />
          <AnalyticsBridge />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
