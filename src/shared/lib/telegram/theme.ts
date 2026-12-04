import { mainButton, miniApp, secondaryButton, themeParams, useSignal } from '@tma.js/sdk-react'
import { getPlatform } from './launch'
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

/**
 * Paints Telegram's header, background and bottom bar with the page background
 * (secondary_bg, spec 005; bg_color on the setup flow's plain pages). A theme key, not an RGB value: the client keeps it in
 * sync when the user switches the Telegram theme.
 */
export function setChromeColors(key: 'secondary_bg_color' | 'bg_color' = 'secondary_bg_color') {
  safe('setHeaderColor', () => miniApp.setHeaderColor(key))
  safe('setBgColor', () => miniApp.setBgColor(key))
  safe('setBottomBarColor', () => miniApp.setBottomBarColor(key))
}

/**
 * Native bottom buttons in Telegram's own button colours (Telegram Wallet look).
 * Explicit, because the SDK restores colours from sessionStorage after a reload,
 * and builds before spec 005 set a monochrome palette there.
 * Secondary: accent text on the section surface (TGUI "bezeled" look).
 */
export function setBottomButtonColors() {
  const button = themeParams.buttonColor()
  const buttonText = themeParams.buttonTextColor()
  const section = themeParams.sectionBgColor() ?? themeParams.bgColor()
  const link = themeParams.linkColor() ?? button
  if (button && buttonText)
    safe('mainButton colors', () => mainButton.setParams({ bgColor: button, textColor: buttonText }))
  if (section && link)
    safe('secondaryButton colors', () => secondaryButton.setParams({ bgColor: section, textColor: link }))
}

/** TGUI platform: iOS look on iOS and macOS clients, Material-like "base" elsewhere. */
export function getTguiPlatform(): 'ios' | 'base' {
  const platform = getPlatform()
  if (platform === 'ios' || platform === 'macos')
    return 'ios'
  if (platform !== 'unknown')
    return 'base'
  // Browser dev mode: no launch params.
  return /iphone|ipad|mac os/i.test(navigator.userAgent) ? 'ios' : 'base'
}

/**
 * Paints the header and the background + bottom bar with explicit #RRGGBB
 * colours, for full-bleed screens such as the onboarding welcome. Call
 * `setChromeColors()` when the screen unmounts to go back to the page background.
 */
export function setChromeColor({ header, background }: { header: `#${string}`, background: `#${string}` }) {
  safe('setHeaderColor', () => miniApp.setHeaderColor(header))
  safe('setBgColor', () => miniApp.setBgColor(background))
  safe('setBottomBarColor', () => miniApp.setBottomBarColor(background))
}

/**
 * Paints only Telegram's header with an explicit colour (a full-bleed hero that
 * runs up under it). Call `setChromeColors()` on unmount to restore it.
 */
export function setHeaderColor(color: `#${string}`) {
  safe('setHeaderColor', () => miniApp.setHeaderColor(color))
}

/** Telegram's button (accent) colour as #RRGGBB, when the theme sends one. */
export function getAccentColor(): `#${string}` | undefined {
  return safe('buttonColor', () => themeParams.buttonColor()) as `#${string}` | undefined
}
