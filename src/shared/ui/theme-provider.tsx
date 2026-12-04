import type { ColorScheme } from '@/shared/lib/telegram-theme'
import { useTelegramColorScheme } from '@/shared/lib/telegram-theme'
import { createContext, useContext, useMemo } from 'react'

/**
 * The theme follows Telegram (themeParams) or, outside Telegram, the system
 * setting. There is no in-app toggle any more (spec 005).
 */
interface ThemeProviderState {
  theme: ColorScheme
}

const ThemeProviderContext = createContext<ThemeProviderState>({ theme: 'light' })

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useTelegramColorScheme()
  const value = useMemo(() => ({ theme }), [theme])

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeProviderContext)
}
