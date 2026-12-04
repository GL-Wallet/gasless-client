import { addToHomeScreen, checkHomeScreenStatus } from '@tma.js/sdk-react'
import { safe, safeAsync } from './safe'

// Per device on purpose (the shortcut is per device), so localStorage, not CloudStorage.
const PROMPTED_KEY = 'gasless/a2hs-prompted'

/**
 * Offers "Add to Home Screen" once, after the first successful transfer.
 * Bot API 8.0+. Skipped when the shortcut exists, the client can't add one,
 * or the prompt was already shown on this device.
 */
export async function maybePromptAddToHomeScreen(): Promise<void> {
  if (localStorage.getItem(PROMPTED_KEY))
    return
  if (!addToHomeScreen.isSupported() || !checkHomeScreenStatus.isSupported())
    return

  const status = await safeAsync('checkHomeScreenStatus', () => checkHomeScreenStatus({ timeout: 3000 }))
  // 'missed' = can be added and is not there yet. 'added', 'unsupported', 'unknown': do nothing.
  if (status !== 'missed')
    return

  localStorage.setItem(PROMPTED_KEY, String(Date.now()))
  safe('addToHomeScreen', () => addToHomeScreen())
}
