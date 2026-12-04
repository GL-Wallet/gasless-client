/**
 * The only place the app talks to the Telegram SDK (@tma.js/sdk-react 3.x).
 * A future SDK major (4.x) should only need changes in this folder and in
 * src/dev/telegram-env.ts. See docs/specs/004-sdk-v3-native.md.
 */
export { useMainButton, useSecondaryButton } from './bottom-buttons'
export type { BottomButtonParams } from './bottom-buttons'
export { detectSecureStorage } from './capabilities'
export { holdClosingConfirmation } from './closing'
export { hapticImpact, hapticNotify, hapticSelection } from './haptics'
export { maybePromptAddToHomeScreen } from './home-screen'
export { initTelegram } from './init'
export { getInitDataRaw, getPlatform, getStartParam, getTelegramUser } from './launch'
export type { TelegramUser } from './launch'
export { scanQrCode } from './qr'
export { shareURL } from './share'
export { setBottomButtonColors, setChromeColors, useTelegramColorScheme } from './theme'
