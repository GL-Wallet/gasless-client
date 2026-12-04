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
 * and re-encoded; used inside the Telegram Mini App by owner decision 2026-12-04.
 * Source, sizes and the licence risk: docs/design/ASSETS.md.
 */
export const STICKERS = {
  'money-with-wings': tg('money-with-wings', 2970), // U+1F4B8
  'check-mark': tg('check-mark', 2970), // U+2705
  'thinking-face': tg('thinking-face', 2970), // U+1F914
} as const satisfies Record<string, StickerSpec>

export type StickerName = keyof typeof STICKERS

/**
 * Which sticker each moment uses. Screens pick by moment, not by file.
 * Only the Send result moments are copied here from proto/visual; the full
 * set lands with that branch. Behind the `stickers` flag (approval pending).
 */
export const STICKER_FOR = {
  sending: 'money-with-wings',
  sent: 'check-mark',
  unsure: 'thinking-face',
} as const satisfies Record<string, StickerName>
