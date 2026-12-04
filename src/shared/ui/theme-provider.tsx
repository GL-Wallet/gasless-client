import { useTelegramColorScheme } from '@/shared/lib/telegram'
import { createContext, useContext, useEffect, useState } from 'react'

type ResolvedTheme = 'dark' | 'light'
/** 'system' = follow Telegram's theme (or the OS outside Telegram). */
type ThemePreference = ResolvedTheme | 'system'

interface ThemeProviderProps {
  children: React.ReactNode
  storageKey?: string
}

interface ThemeProviderState {
  /** The theme in effect. Existing consumers compare it with 'light' / 'dark'. */
  theme: ResolvedTheme
  /** What the user chose: a manual override, or 'system'. */
  preference: ThemePreference
  /**
   * Manual override. Choosing the theme Telegram already uses clears the
   * override, so the app follows Telegram again from then on.
   */
  setTheme: (theme: ResolvedTheme | 'system') => void
}

const ThemeProviderContext = createContext<ThemeProviderState>({
  theme: 'dark',
  preference: 'system',
  setTheme: () => null,
})

function useOsColorScheme(): ResolvedTheme {
  const query = '(prefers-color-scheme: dark)'
  const [dark, setDark] = useState(() => window.matchMedia?.(query).matches ?? true)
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

export function ThemeProvider({
  children,
  storageKey = 'vite-ui-theme',
  ...props
}: ThemeProviderProps) {
  // Before 004 the default was 'dark' and 'system' meant the OS. Only users who
  // tapped the toggle have a stored value, and that stays their override.
  const [preference, setPreference] = useState<ThemePreference>(
    () => (localStorage.getItem(storageKey) as ThemePreference) || 'system',
  )
  const telegramScheme = useTelegramColorScheme()
  const osScheme = useOsColorScheme()
  const followed = telegramScheme ?? osScheme
  const theme: ResolvedTheme = preference === 'system' ? followed : preference

  useEffect(() => {
    const root = window.document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(theme)
  }, [theme])

  const value: ThemeProviderState = {
    theme,
    preference,
    setTheme: (next) => {
      if (next === 'system' || next === followed) {
        localStorage.removeItem(storageKey)
        setPreference('system')
        return
      }
      localStorage.setItem(storageKey, next)
      setPreference(next)
    },
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error('useTheme must be used within a ThemeProvider')

  return context
}
