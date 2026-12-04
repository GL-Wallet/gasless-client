import { setChromeColor, setChromeColors } from '@/shared/lib/telegram'

/** Keep in step with --gl-welcome-top / --gl-welcome-bottom (tokens.css). */
const HERO_TOP = '#5cc0ff'
const HERO_BOTTOM = '#7fd0ff'

/**
 * Paints Telegram's header with the welcome hero's top colour and the
 * background and bottom bar with its bottom colour, so the welcome screen
 * bleeds to the edges. Returns the restore function.
 */
export function paintHeroChrome(): () => void {
  setChromeColor({ header: HERO_TOP, background: HERO_BOTTOM })
  return () => setChromeColors()
}
