import type { StickerName } from './sticker-registry'
import { Sticker } from './Sticker'
import { STICKER_FOR } from './sticker-registry'

export type StateScene = 'empty' | 'success' | 'connect' | 'error'

const SCENE_STICKER: Record<StateScene, StickerName> = {
  empty: STICKER_FOR.empty,
  success: STICKER_FOR.success,
  connect: STICKER_FOR.connect,
  error: STICKER_FOR.error,
}

interface StateArtProps {
  scene: StateScene
  size?: number
  /** Change it to play the sticker again (a new success, a retry that failed again). */
  playKey?: number
  className?: string
}

/**
 * State art (empty, success, connect, error). Kept as a stable name for screens;
 * each scene renders a Telegram-style sticker (Fluent Emoji, MIT): mailbox,
 * party popper, link, thinking face. Animated ones play once. Decorative: the
 * screen's text carries the meaning.
 */
export function StateArt({ scene, size = 120, playKey = 0, className }: StateArtProps) {
  return <Sticker name={SCENE_STICKER[scene]} size={size} playKey={playKey} className={className} />
}
