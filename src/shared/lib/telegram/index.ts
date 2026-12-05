/**
 * The only place the app talks to the Telegram SDK (@tma.js/sdk-react 3.x).
 * A future SDK major (4.x) should only need changes in this folder and in
 * src/dev/telegram-env.ts. See openspec/specs/native-sdk/spec.md.
 */
export { useBottomButtonsVisible, useMainButton, useSecondaryButton, useSuppressBottomButtons } from './bottom-buttons'
export type { BottomButtonParams } from './bottom-buttons'
export { detectSecureStorage } from './capabilities'
export { readClipboardQuietly } from './clipboard'
export { holdClosingConfirmation } from './closing'
export { canDownloadFile, canShareToStory, downloadFile, shareToStory } from './files'
export { hapticImpact, hapticNotify, hapticSelection } from './haptics'
export { canOfferAddToHome, getHomeScreenStatus, markAddToHomeOffered, maybePromptAddToHomeScreen, onHomeScreenAdded, requestAddToHomeScreen } from './home-screen'
export type { HomeScreenState } from './home-screen'
export { initTelegram } from './init'
export { getInitDataRaw, getLaunchId, getPlatform, getStartParam, getTelegramUser, isDesktopPlatform } from './launch'
export type { TelegramUser } from './launch'
export { openExternalLink } from './links'
export { scanQrCode } from './qr'
export { canShareMessage, openTelegramLink, shareMessage, shareURL, shareUrl, shareWithFallback } from './share'
export type { ShareResult } from './share'
export { getAccentColor, getTguiPlatform, setBottomButtonColors, setChromeColor, setChromeColors, setChromeDimmed, setChromePalette, setHeaderColor, useTelegramColorScheme } from './theme'
export { canRequestWriteAccess, requestWriteAccess } from './write-access'
// SDK components used directly by the app (stateful objects with their own
// mount/isSupported API). Re-exported here so no file outside this folder
// imports the SDK package.
export { backButton, biometry, cloudStorage, settingsButton } from '@tma.js/sdk-react'
