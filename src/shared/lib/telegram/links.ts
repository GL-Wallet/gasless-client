import { openLink as sdkOpenLink, openTelegramLink as sdkOpenTelegramLink } from '@tma.js/sdk-react'
import { safe } from './safe'

function isTelegramLink(url: string) {
  try {
    return new URL(url).hostname === 't.me'
  }
  catch {
    return false
  }
}

/**
 * Opens an external link the Telegram way: t.me links inside Telegram (chats,
 * channels, bots), anything else in the in-app browser. Falls back to a new
 * tab outside Telegram (browser dev mode).
 */
export function openExternalLink(url: string) {
  const done = isTelegramLink(url)
    ? safe('openTelegramLink', () => {
        sdkOpenTelegramLink(url)
        return true
      })
    : safe('openLink', () => {
        sdkOpenLink(url)
        return true
      })
  if (!done)
    window.open(url, '_blank', 'noopener,noreferrer')
}
