import { mainButton, miniApp, secondaryButton, themeParams, useSignal } from '@tma.js/sdk-react'
import { safe } from './safe'

/**
 * Telegram's color scheme, from themeParams (bg_color brightness).
 * Undefined outside Telegram, where the caller falls back to the OS setting.
 */
export function useTelegramColorScheme(): 'dark' | 'light' | undefined {
  const isMounted = useSignal(themeParams.isMounted)
  const isDark = useSignal(themeParams.isDark)
  if (!isMounted)
    return undefined
  return isDark ? 'dark' : 'light'
}

type Rgb = `#${string}`

/** Paints Telegram's header, background and bottom bar to match the app surface. */
export function setChromeColors(color: Rgb) {
  safe('setHeaderColor', () => miniApp.setHeaderColor(color))
  safe('setBgColor', () => miniApp.setBgColor(color))
  safe('setBottomBarColor', () => miniApp.setBottomBarColor(color))
}

/**
 * App palette for the native bottom buttons (monochrome, like the in-page
 * primary button). Without this they use Telegram's button_color (blue).
 */
export function setBottomButtonColors(scheme: 'dark' | 'light') {
  const main = scheme === 'dark'
    ? { bgColor: '#fafafa', textColor: '#171717' } as const
    : { bgColor: '#000000', textColor: '#fafafa' } as const
  const secondary = scheme === 'dark'
    ? { bgColor: '#262626', textColor: '#fafafa' } as const
    : { bgColor: '#f5f5f5', textColor: '#171717' } as const
  safe('mainButton colors', () => mainButton.setParams(main))
  safe('secondaryButton colors', () => secondaryButton.setParams(secondary))
}
