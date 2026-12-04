import { useTelegramColorScheme } from '@/shared/lib/telegram'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'

export type ColorScheme = 'light' | 'dark'

/**
 * The theme follows Telegram (themeParams) or, outside Telegram, the system
 * setting. There is no in-app toggle (spec 005): Telegram owns the colours.
 */
interface ThemeProviderState {
  theme: ColorScheme
}

const ThemeProviderContext = createContext<ThemeProviderState>({ theme: 'light' })

/** The toggle removed in spec 005 stored its choice here; drop it so it never comes back. */
const LEGACY_STORAGE_KEY = 'vite-ui-theme'

function useOsColorScheme(): ColorScheme {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const mql = window.matchMedia?.(query)
    if (!mql)
      return
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])
  return dark ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const telegramScheme = useTelegramColorScheme()
  const osScheme = useOsColorScheme()
  const theme = telegramScheme ?? osScheme

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY)
    }
    catch {
      // Storage unavailable: nothing to clean up.
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(theme)
    root.style.colorScheme = theme
  }, [theme])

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
