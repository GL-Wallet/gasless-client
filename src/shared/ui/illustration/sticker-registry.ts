export interface StickerSpec {
  /** Animated WebP: 240 px (2x of 120 pt), 320 px for hero stickers. */
  src: string
  /** Its first frame, still WebP: shown first and under reduced motion. */
  poster: string
  /** One play in ms (sum of frame durations). Update after a re-encode. */
  ms: number
}

/** Files live in public/stickers/tg/ (self-hosted; never load the SpaceUI CDN at runtime). */
const DIR = `${import.meta.env.BASE_URL}stickers/tg/`

function tg(name: string, ms: number): StickerSpec {
  return { src: `${DIR}${name}.webp`, poster: `${DIR}${name}.poster.webp`, ms }
}

/**
 * Telegram animated emoji (artwork (c) Telegram), taken once from the SpaceUI CDN
 * and re-encoded; used inside the Telegram Mini App by owner decision 2026-12-04 (approval
 * pending: copied from proto/visual 5bf9b3d for the setup-flow preview).
 * Source, sizes and the licence risk: docs/design/ASSETS.md.
 */
export const STICKERS = {
  'locked-with-key': tg('locked-with-key', 2970), // U+1F510
  'see-no-evil': tg('see-no-evil', 2970), // U+1F648
  'mobile-arrow': tg('mobile-arrow', 2970), // U+1F4F2
  'party-popper': tg('party-popper', 2970), // U+1F389
  'check-mark': tg('check-mark', 2970), // U+2705
  'thinking-face': tg('thinking-face', 2970), // U+1F914
} as const satisfies Record<string, StickerSpec>

export type StickerName = keyof typeof STICKERS
