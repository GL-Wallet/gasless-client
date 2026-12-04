import eyesPoster from './stickers/eyes.poster.webp'
import eyes from './stickers/eyes.webp'
import handshakePoster from './stickers/handshake.poster.webp'
import handshake from './stickers/handshake.webp'
import loveLetterPoster from './stickers/love-letter.poster.webp'
import loveLetter from './stickers/love-letter.webp'
import palmUpPoster from './stickers/palm-up.poster.webp'
import palmUp from './stickers/palm-up.webp'
import partyPopperPoster from './stickers/party-popper.poster.webp'
import partyPopper from './stickers/party-popper.webp'
import rocketPoster from './stickers/rocket.poster.webp'
import rocket from './stickers/rocket.webp'
import seeNoEvilPoster from './stickers/see-no-evil.poster.webp'
import seeNoEvil from './stickers/see-no-evil.webp'
import spiralCalendarPoster from './stickers/spiral-calendar.poster.webp'
import spiralCalendar from './stickers/spiral-calendar.webp'
import starStruckPoster from './stickers/star-struck.poster.webp'
import starStruck from './stickers/star-struck.webp'
import starPoster from './stickers/star.poster.webp'
import star from './stickers/star.webp'
import sunglassesPoster from './stickers/sunglasses.poster.webp'
import sunglasses from './stickers/sunglasses.webp'
import thinkingFacePoster from './stickers/thinking-face.poster.webp'
import thinkingFace from './stickers/thinking-face.webp'
import thumbsUpPoster from './stickers/thumbs-up.poster.webp'
import thumbsUp from './stickers/thumbs-up.webp'
import zipperMouthPoster from './stickers/zipper-mouth.poster.webp'
import zipperMouth from './stickers/zipper-mouth.webp'

export interface StickerSpec {
  /** Animated WebP, 256 px, 20 fps. */
  src: string
  /** Its first frame, still WebP: shown first and under reduced motion. */
  poster: string
  /** One play in ms (frames x 50). Update after a re-encode. */
  ms: number
}

/**
 * Microsoft Fluent Emoji Animated (MIT), the only illustration source
 * (owner decision 2026-12-04). Files and licence: stickers/, docs/design/ASSETS.md.
 */
export const STICKERS = {
  'rocket': { src: rocket, poster: rocketPoster, ms: 3050 }, // U+1F680 Rocket
  'zipper-mouth': { src: zipperMouth, poster: zipperMouthPoster, ms: 3900 }, // U+1F910 Zipper-mouth face
  'see-no-evil': { src: seeNoEvil, poster: seeNoEvilPoster, ms: 2950 }, // U+1F648 See-no-evil monkey
  'sunglasses': { src: sunglasses, poster: sunglassesPoster, ms: 3050 }, // U+1F60E Smiling face with sunglasses
  'star': { src: star, poster: starPoster, ms: 3000 }, // U+2B50 Star
  'party-popper': { src: partyPopper, poster: partyPopperPoster, ms: 2550 }, // U+1F389 Party popper
  'thumbs-up': { src: thumbsUp, poster: thumbsUpPoster, ms: 2150 }, // U+1F44D Thumbs up (Default)
  'thinking-face': { src: thinkingFace, poster: thinkingFacePoster, ms: 3050 }, // U+1F914 Thinking face
  'eyes': { src: eyes, poster: eyesPoster, ms: 2050 }, // U+1F440 Eyes
  'handshake': { src: handshake, poster: handshakePoster, ms: 2700 }, // U+1F91D Handshake (Default)
  'star-struck': { src: starStruck, poster: starStruckPoster, ms: 3000 }, // U+1F929 Star-struck
  'spiral-calendar': { src: spiralCalendar, poster: spiralCalendarPoster, ms: 1800 }, // U+1F5D3 Spiral calendar
  'palm-up': { src: palmUp, poster: palmUpPoster, ms: 2200 }, // U+1FAF4 Palm up hand (Default)
  'love-letter': { src: loveLetter, poster: loveLetterPoster, ms: 2750 }, // U+1F48C Love letter
} as const satisfies Record<string, StickerSpec>

export type StickerName = keyof typeof STICKERS

/** Which sticker each moment uses. Screens pick by moment, not by file. */
export const STICKER_FOR = {
  welcome: 'rocket',
  passcodeIntro: 'zipper-mouth',
  passcode: 'see-no-evil',
  faceId: 'sunglasses',
  addToHome: 'star',
  success: 'party-popper',
  sent: 'thumbs-up',
  error: 'thinking-face',
  empty: 'eyes',
  connect: 'handshake',
  rewards: 'star-struck',
  payroll: 'spiral-calendar',
  request: 'palm-up',
  giftLink: 'love-letter',
} as const satisfies Record<string, StickerName>
