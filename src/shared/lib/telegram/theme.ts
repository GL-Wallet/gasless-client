import type { TelegramPalette } from '@/shared/lib/appearance'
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

let chromePalette: TelegramPalette | null = null
let lastChromeKey: 'secondary_bg_color' | 'bg_color' = 'secondary_bg_color'
let headerOverride: `#${string}` | null = null
/** Open sheets (a count: sheets can stack). While > 0 the chrome takes the scrim's tint. */
let dimCount = 0

/**
 * The Appearance override (Light/Dark) for the Telegram chrome, or null to follow
 * Telegram's theme keys. Repaints the chrome with the last page key at once.
 */
export function setChromePalette(palette: TelegramPalette | null) {
  chromePalette = palette
  setChromeColors(lastChromeKey)
}

/**
 * Paints Telegram's header, background and bottom bar with the page background
 * (secondary_bg, spec 005; bg_color on the setup flow's plain pages). A theme key, not an RGB value: the client keeps it in
 * sync when the user switches the Telegram theme.
 */
export function setChromeColors(key: 'secondary_bg_color' | 'bg_color' = 'secondary_bg_color') {
  lastChromeKey = key
  // Appearance Light/Dark: Telegram's theme keys would paint Telegram's colours, so use the palette's.
  let color: string = chromePalette ? chromePalette[key] : key
  let header: string = headerOverride ?? color
  if (dimCount > 0) {
    // Under a sheet's scrim Telegram's header and bottom bar take the same dimmed
    // colour as the page (owner 2026-12-04, Desktop: light bars around a dark page).
    color = dimmed(resolveHex(color)) ?? color
    header = dimmed(resolveHex(header)) ?? header
  }
  safe('setHeaderColor', () => miniApp.setHeaderColor(header as never))
  safe('setBgColor', () => miniApp.setBgColor(color as never))
  safe('setBottomBarColor', () => miniApp.setBottomBarColor(color as never))
}

/** A sheet opened (true) or closed (false): tint or restore Telegram's header and bottom bar. */
export function setChromeDimmed(on: boolean) {
  dimCount = Math.max(0, dimCount + (on ? 1 : -1))
  setChromeColors(lastChromeKey)
}

function resolveHex(value: string): string | undefined {
  if (value.startsWith('#'))
    return value
  const fromTheme = value === 'bg_color' ? safe('bgColor', () => themeParams.bgColor()) : safe('secondaryBgColor', () => themeParams.secondaryBgColor())
  return fromTheme ?? undefined
}

/** The colour seen through the scrim (--ds-scrim, black at 25 % light / 50 % dark). */
function dimmed(hex: string | undefined): `#${string}` | undefined {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex))
    return undefined
  const m = /rgba?\(\s*\d+\s+\d+\s+\d+\s*\/\s*([\d.]+)\s*\)|rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--ds-scrim'))
  const alpha = Number(m?.[1] ?? m?.[2] ?? 0.4)
  const n = Number.parseInt(hex.slice(1), 16)
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map(c => Math.round(c * (1 - alpha)))
  return `#${ch.map(c => c.toString(16).padStart(2, '0')).join('')}`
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
 * Paints Telegram's header with an explicit colour while a full-bleed hero runs
 * up under it (it survives later setChromeColors calls). Null restores the
 * page colour.
 */
export function setHeaderColor(color: `#${string}` | null) {
  headerOverride = color
  setChromeColors(lastChromeKey)
}

/** Telegram's button (accent) colour as #RRGGBB, when the theme sends one. */
export function getAccentColor(): `#${string}` | undefined {
  return safe('buttonColor', () => themeParams.buttonColor()) as `#${string}` | undefined
}
