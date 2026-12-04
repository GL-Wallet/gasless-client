import checkMarkUrl from './stickers/check-mark.webp'
import electricPlugUrl from './stickers/electric-plug.webp'
import linkUrl from './stickers/link.webp'
import lockedUrl from './stickers/locked.webp'
import mailboxUrl from './stickers/mailbox.webp'
import partyPopperPosterUrl from './stickers/party-popper.poster.webp'
import partyPopperUrl from './stickers/party-popper.webp'
import seeNoEvilPosterUrl from './stickers/see-no-evil.poster.webp'
import seeNoEvilUrl from './stickers/see-no-evil.webp'
import shieldUrl from './stickers/shield.webp'
import thinkingFacePosterUrl from './stickers/thinking-face.poster.webp'
import thinkingFaceUrl from './stickers/thinking-face.webp'
import warningUrl from './stickers/warning.webp'

/**
 * 'animated': Fluent Emoji Animated, an animated WebP (160 px, 20 fps) plus a still
 * poster (its first frame). `ms` is one loop.
 * 'still': Fluent Emoji 3D, a still WebP (192 px) that floats gently.
 */
export type StickerSpec =
  | { kind: 'animated', src: string, poster: string, ms: number }
  | { kind: 'still', src: string }

/**
 * Stable sticker names (Telegram animated-emoji style, like Walt's stickers).
 * Files: Microsoft Fluent Emoji, MIT (stickers/LICENSE, docs/design/ASSETS.md).
 * Swap a file behind a name without touching screens.
 */
export const STICKERS = {
  'see-no-evil': { kind: 'animated', src: seeNoEvilUrl, poster: seeNoEvilPosterUrl, ms: 2950 },
  'party-popper': { kind: 'animated', src: partyPopperUrl, poster: partyPopperPosterUrl, ms: 2550 },
  'thinking-face': { kind: 'animated', src: thinkingFaceUrl, poster: thinkingFacePosterUrl, ms: 3050 },
  'locked': { kind: 'still', src: lockedUrl },
  'shield': { kind: 'still', src: shieldUrl },
  'check-mark': { kind: 'still', src: checkMarkUrl },
  'warning': { kind: 'still', src: warningUrl },
  'mailbox': { kind: 'still', src: mailboxUrl },
  'link': { kind: 'still', src: linkUrl },
  'electric-plug': { kind: 'still', src: electricPlugUrl },
} as const satisfies Record<string, StickerSpec>

export type StickerName = keyof typeof STICKERS

/** Which sticker each moment uses. Screens pick by moment, not by file. */
export const STICKER_FOR = {
  passcodeIntro: 'locked',
  passcodeEntry: 'see-no-evil',
  success: 'party-popper',
  successCheck: 'check-mark',
  error: 'thinking-face',
  warning: 'warning',
  empty: 'mailbox',
  connect: 'link',
} as const satisfies Record<string, StickerName>
