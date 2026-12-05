import { addToHomeScreen, checkHomeScreenStatus, on } from '@tma.js/sdk-react'
import { safe, safeAsync } from './safe'

/** isSupported() itself throws when the SDK is not initialised (plain web): false then. */
function supported(): boolean {
  return safe('home screen isSupported', () => addToHomeScreen.isSupported() && checkHomeScreenStatus.isSupported()) ?? false
}

// Per device on purpose (the shortcut is per device), so localStorage, not CloudStorage.
const PROMPTED_KEY = 'gasless/a2hs-prompted'

/**
 * Whether to show the full-screen "Open Gasless in one tap" promo now: once
 * per device, after the first successful transfer, only when the client can
 * add the shortcut and it is not there yet. Does not mark it shown.
 */
export async function canOfferAddToHome(): Promise<boolean> {
  try {
    if (localStorage.getItem(PROMPTED_KEY))
      return false
  }
  catch {
    return false
  }
  return (await getHomeScreenStatus()) === 'missed'
}

/** The promo was shown on this device: never again (shared with the old prompt). */
export function markAddToHomeOffered() {
  try {
    localStorage.setItem(PROMPTED_KEY, String(Date.now()))
  }
  catch {}
}

export type HomeScreenState = 'added' | 'missed' | 'unsupported' | 'unknown'

/**
 * Whether this device can get a home screen shortcut (Bot API 8.0+).
 * 'missed' = can be added and is not there yet. Never throws.
 */
export async function getHomeScreenStatus(): Promise<HomeScreenState> {
  if (!supported())
    return 'unsupported'
  const status = await safeAsync('checkHomeScreenStatus', () => checkHomeScreenStatus({ timeout: 3000 }))
  return status === 'added' || status === 'missed' || status === 'unsupported' ? status : 'unknown'
}

/** Opens the native "Add to Home Screen" dialog. False when the client can't. */
export function requestAddToHomeScreen(): boolean {
  if (!safe('addToHomeScreen isSupported', () => addToHomeScreen.isSupported()))
    return false
  return safe('addToHomeScreen', () => {
    addToHomeScreen()
    return true
  }) ?? false
}

/** Fires when the user confirmed the native dialog. Returns the unsubscribe. */
export function onHomeScreenAdded(listener: () => void): () => void {
  return safe('on home_screen_added', () => on('home_screen_added', listener)) ?? (() => {})
}
