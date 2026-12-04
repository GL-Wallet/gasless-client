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
  'locked-with-key': tg('locked-with-key', 2970), // U+1F510
  'see-no-evil': tg('see-no-evil', 2970), // U+1F648
  'sunglasses': tg('sunglasses', 2970), // U+1F60E
  'mobile-arrow': tg('mobile-arrow', 2970), // U+1F4F2
  'party-popper': tg('party-popper', 2970), // U+1F389
  'check-mark': tg('check-mark', 2970), // U+2705
  'thinking-face': tg('thinking-face', 2970), // U+1F914
  'inbox-tray': tg('inbox-tray', 2970), // U+1F4E5
  'handshake': tg('handshake', 2970), // U+1F91D
  'trophy': tg('trophy', 2970), // U+1F3C6
  'briefcase': tg('briefcase', 2970), // U+1F4BC
  'palm-up': tg('palm-up', 1885), // U+1FAF4
  'love-letter': tg('love-letter', 2970), // U+1F48C
} as const satisfies Record<string, StickerSpec>

export type StickerName = keyof typeof STICKERS

/** Which sticker each moment uses. Screens pick by moment, not by file. */
export const STICKER_FOR = {
  welcome: 'money-with-wings',
  passcodeIntro: 'locked-with-key',
  passcode: 'see-no-evil',
  faceId: 'sunglasses',
  addToHome: 'mobile-arrow',
  success: 'party-popper',
  sent: 'check-mark',
  error: 'thinking-face',
  empty: 'inbox-tray',
  connect: 'handshake',
  rewards: 'trophy',
  payroll: 'briefcase',
  request: 'palm-up',
  giftLink: 'love-letter',
} as const satisfies Record<string, StickerName>
