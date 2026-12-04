import { setChromeColor, setChromeColors } from '@/shared/lib/telegram'

/** Keep in step with --gl-welcome-top / --gl-welcome-bottom (tokens.css). */
const HERO_TOP = '#2f8ff0'
const HERO_BOTTOM = '#6cc0fa'

/**
 * Paints Telegram's header with the welcome hero's top colour and the
 * background and bottom bar with its bottom colour, so the welcome screen
 * bleeds to the edges. Returns the restore function.
 */
export function paintHeroChrome(): () => void {
  setChromeColor({ header: HERO_TOP, background: HERO_BOTTOM })
  return () => setChromeColors()
}
