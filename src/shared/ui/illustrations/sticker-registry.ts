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
 * Why each sticker: docs/design/STICKERS.md. Source and licence risk: docs/design/ASSETS.md.
 */
export const STICKERS = {
  'money-with-wings': tg('money-with-wings', 2970), // U+1F4B8 Money With Wings
  'key': tg('key', 2600), // U+1F511 Key
  'locked-with-key': tg('locked-with-key', 2970), // U+1F510 Closed Lock With Key
  'see-no-evil': tg('see-no-evil', 2970), // U+1F648 See-No-Evil Monkey
  'thinking-face': tg('thinking-face', 2970), // U+1F914 Thinking Face
  'shushing-face': tg('shushing-face', 2970), // U+1F92B Face With Finger Covering Closed Lips
  'check-mark': tg('check-mark', 2970), // U+2705 White Heavy Check Mark
  'mobile-arrow': tg('mobile-arrow', 2970), // U+1F4F2 Mobile Phone With Rightwards Arrow At Left
  'party-popper': tg('party-popper', 2970), // U+1F389 Party Popper
  'confused-face': tg('confused-face', 2970), // U+1F615 Confused Face
  'high-voltage': tg('high-voltage', 2970), // U+26A1 High Voltage Sign
  'hourglass': tg('hourglass', 2970), // U+23F3 Hourglass With Flowing Sand
  'eyes': tg('eyes', 2970), // U+1F440 Eyes
  'money-bag': tg('money-bag', 2970), // U+1F4B0 Money Bag
  'inbox-tray': tg('inbox-tray', 2970), // U+1F4E5 Inbox Tray
  'love-letter': tg('love-letter', 2970), // U+1F48C Love Letter
  'briefcase': tg('briefcase', 2970), // U+1F4BC Briefcase
  'handshake': tg('handshake', 2970), // U+1F91D Handshake
  'sleeping-face': tg('sleeping-face', 2970), // U+1F634 Sleeping Face
  'toolbox': tg('toolbox', 2970), // U+1F9F0 Toolbox
  'rocket': tg('rocket', 2970), // U+1F680 Rocket
  'incoming-envelope': tg('incoming-envelope', 2860), // U+1F4E8 Incoming Envelope
  'seedling': tg('seedling', 1980), // U+1F331 Seedling
} as const satisfies Record<string, StickerSpec>

export type StickerName = keyof typeof STICKERS

/**
 * Which sticker each moment uses. Screens pick by moment, not by file:
 * `<Sticker name={STICKER_FOR.sent} />`. Never show a sticker on a screen that
 * has no key here; add the moment to docs/design/STICKERS.md first.
 */
export const STICKER_FOR = {
  // Onboarding
  welcome: 'rocket',
  createOrImport: 'key',
  passcodeIntro: 'locked-with-key',
  passcode: 'see-no-evil',
  passcodeWrong: 'thinking-face',
  faceId: 'locked-with-key',
  unlock: 'locked-with-key',
  seedIntro: 'shushing-face',
  seedReveal: 'shushing-face',
  seedCheckSuccess: 'check-mark',
  import: 'key',
  addToHome: 'mobile-arrow',
  walletReady: 'party-popper',
  // Send
  sendAmount: 'money-with-wings',
  sendRecipientEmpty: 'money-with-wings',
  insufficientFunds: 'confused-face',
  noTrxFee: 'high-voltage',
  sending: 'money-with-wings',
  sent: 'check-mark',
  outcomeUnknown: 'hourglass',
  sendFailed: 'confused-face',
  unsure: 'thinking-face',
  networkError: 'thinking-face',
  sessionExpired: 'hourglass',
  // Receive
  depositWaiting: 'eyes',
  depositReceived: 'money-bag',
  // Home pull to refresh (an approved sticker, small)
  homeRefresh: 'money-bag',
  // Exchange
  exchangeInProgress: 'hourglass',
  exchangeDone: 'check-mark',
  // Activity
  activityEmpty: 'seedling',
  // Rewards
  inviteFriends: 'love-letter',
  rewardEarned: 'party-popper',
  // Payroll
  payrollIntro: 'briefcase',
  payrollDone: 'check-mark',
  // Requests
  requestCreate: 'incoming-envelope',
  requestReceived: 'incoming-envelope',
  requestPaid: 'check-mark',
  // Checks
  checkCreate: 'love-letter',
  checkClaimed: 'party-popper',
  checkExpired: 'inbox-tray',
  // Wallets
  connectWallet: 'handshake',
  walletConnected: 'check-mark',
  // Notifications
  notificationsOptIn: 'inbox-tray',
  // Errors
  offline: 'sleeping-face',
  maintenance: 'toolbox',
  genericError: 'thinking-face',
  // Security
  securityTip: 'locked-with-key',
} as const satisfies Record<string, StickerName>
