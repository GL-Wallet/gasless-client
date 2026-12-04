import { readTextFromClipboard } from '@tma.js/sdk-react'
import { safe, safeAsync } from './safe'

/**
 * Reads the clipboard without ever showing a permission prompt (smart paste on Send).
 * 1. Telegram's `readTextFromClipboard` when the client supports it (an empty answer falls through).
 * 2. Otherwise the browser clipboard, but only when the permission is already
 *    granted: `readText()` without it would pop a prompt or a "Paste" bubble.
 * Any refusal or error gives null: the caller shows nothing.
 */
export async function readClipboardQuietly(): Promise<string | null> {
  if (safe('readTextFromClipboard support', () => readTextFromClipboard.isAvailable())) {
    // A client that never answers must not hold the chip back: give up after 1.5 s.
    const text = await Promise.race([
      safeAsync('readTextFromClipboard', () => readTextFromClipboard()),
      new Promise<undefined>(resolve => setTimeout(resolve, 1500)),
    ])
    // Telegram answers null outside a user gesture or for some bots: try the browser next.
    if (typeof text === 'string' && text)
      return text
  }
  try {
    if (!navigator.clipboard?.readText || !navigator.permissions?.query)
      return null
    const status = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName })
    if (status.state !== 'granted')
      return null
    return await navigator.clipboard.readText()
  }
  catch {
    return null
  }
}
