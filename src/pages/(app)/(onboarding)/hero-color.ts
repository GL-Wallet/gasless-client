import { setChromeColor, setChromeColors } from '@/shared/lib/telegram'

/** Keep in step with --gl-mesh-top / --gl-mesh-blue (glass.css). */
const HERO_TOP: Record<'light' | 'dark', `#${string}`> = { light: '#ffffff', dark: '#050608' }
const HERO_BOTTOM: Record<'light' | 'dark', `#${string}`> = { light: '#2b63f5', dark: '#2459e8' }

/**
 * Paints Telegram's header with the welcome hero's top colour and the
 * background and bottom bar with its bottom colour, so the welcome screen
 * bleeds to the edges. Returns the restore function.
 */
export function paintHeroChrome(dark = false): () => void {
  const mode = dark ? 'dark' : 'light'
  setChromeColor({ header: HERO_TOP[mode], background: HERO_BOTTOM[mode] })
  return () => setChromeColors()
}
