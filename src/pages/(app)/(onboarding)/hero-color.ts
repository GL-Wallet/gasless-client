import { getAccentColor, setChromeColor, setChromeColors } from '@/shared/lib/telegram'

type Hex = `#${string}`

/** sRGB mix of a #RRGGBB colour toward `to`, like CSS color-mix(in srgb, a p%, to). */
function mix(hex: string, to: 0 | 255, keep: number): Hex | undefined {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex)
  if (!m)
    return undefined
  const channel = (h: string) => Math.round(Number.parseInt(h, 16) * keep + to * (1 - keep))
    .toString(16)
    .padStart(2, '0')
  return `#${channel(m[1])}${channel(m[2])}${channel(m[3])}`
}

/**
 * Paints Telegram's header with the hero's top colour and the background and
 * bottom bar with its bottom colour (tokens.css --ds-hero-top / --ds-hero), so
 * the welcome screen bleeds to the edges. Returns the restore function.
 */
export function paintHeroChrome(): () => void {
  const accent = getAccentColor()
  const top = accent && mix(accent, 255, 0.88)
  const bottom = accent && mix(accent, 0, 0.74)
  if (!top || !bottom)
    return () => {}
  setChromeColor({ header: top, background: bottom })
  return () => setChromeColors()
}
