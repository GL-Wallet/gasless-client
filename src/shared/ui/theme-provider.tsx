import type { Appearance, ColorScheme } from '@/shared/lib/appearance'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  applyPaletteOverride,
  isAppearance,
  overridePalette,
  readStoredAppearance,
  resolveColorScheme,
  writeStoredAppearance,
} from '@/shared/lib/appearance'
import { startPerfClassProbe } from '@/shared/lib/perf-class'
import { setChromePalette, useTelegramColorScheme } from '@/shared/lib/telegram'

export type { Appearance, ColorScheme } from '@/shared/lib/appearance'

/** Remote copy of the choice (CloudStorage, wired by the app layer). */
export interface AppearanceStore {
  load: () => Promise<string | null>
  save: (choice: Appearance) => Promise<void>
}

/**
 * The theme: the Appearance choice (More ▸ Appearance). System follows Telegram
 * (themeParams, live on themeChanged) or, outside Telegram, the OS setting;
 * Light / Dark override it with Telegram iOS's palette (shared/lib/appearance).
 */
interface ThemeProviderState {
  theme: ColorScheme
  appearance: Appearance
  setAppearance: (choice: Appearance) => void
}

const ThemeProviderContext = createContext<ThemeProviderState>({ theme: 'light', appearance: 'system', setAppearance: () => {} })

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

interface ViewTransitionDoc { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }

/** A 200 ms crossfade of the whole page (View Transitions), or an instant switch. */
function crossfade(update: () => void) {
  const doc = document as unknown as ViewTransitionDoc
  if (!doc.startViewTransition) {
    update()
    return
  }
  const root = document.documentElement
  root.dataset.themeSwitch = ''
  // The snapshot is taken when the callback returns: commit synchronously.
  // eslint-disable-next-line react-dom/no-flush-sync
  const vt = doc.startViewTransition(() => flushSync(update))
  vt.finished.finally(() => delete root.dataset.themeSwitch)
}

export function ThemeProvider({ children, store }: { children: React.ReactNode, store?: AppearanceStore }) {
  const telegramScheme = useTelegramColorScheme()
  const osScheme = useOsColorScheme()
  const [appearance, setAppearanceState] = useState<Appearance>(readStoredAppearance)
  const theme = resolveColorScheme(appearance, telegramScheme, osScheme)

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY)
    }
    catch {
      // Storage unavailable: nothing to clean up.
    }
  }, [])

  // Device performance class (perf-class.ts): after the first paint it writes
  // html[data-perf], which glass.css uses to drop the blur and the endless loops.
  // Wired here because this provider mounts once, on every screen; the probe is
  // idempotent, so a second call from main.tsx is a no-op.
  useEffect(() => {
    startPerfClassProbe()
  }, [])

  // CloudStorage holds the choice across devices; the local mirror paints first.
  useEffect(() => {
    if (!store)
      return
    let cancelled = false
    store.load().then((remote) => {
      if (cancelled || !isAppearance(remote))
        return
      writeStoredAppearance(remote)
      setAppearanceState(remote)
    }).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [store])

  // Before paint: the palette vars, the scheme class and Telegram's chrome together.
  useLayoutEffect(() => {
    const palette = overridePalette(appearance)
    applyPaletteOverride(palette)
    setChromePalette(palette)
  }, [appearance])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(theme)
    root.style.colorScheme = theme
  }, [theme])

  const setAppearance = useCallback((choice: Appearance) => {
    writeStoredAppearance(choice)
    void store?.save(choice).catch(() => {})
    crossfade(() => setAppearanceState(choice))
  }, [store])

  const value = useMemo(() => ({ theme, appearance, setAppearance }), [theme, appearance, setAppearance])

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeProviderContext)
}
