import { openLink, openTelegramLink } from '@tma.js/sdk-react'
import { isTelegramRuntime } from '../runtime'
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
 * Opens a link that leaves the app: terms, privacy, a t.me link, a wallet deep
 * link or universal link, a wallet store page. Inside Telegram, t.me links open
 * in Telegram (chats, channels, bots) and the rest through openLink (the in-app
 * browser; the webview blocks navigation to other apps); custom schemes such as
 * `tronlinkoutside://` may still be refused there, which is why the connect
 * screen also offers "copy link". Outside Telegram: https opens in a new tab,
 * custom schemes replace the location (the OS hands them to the app).
 * Returns false when nothing could be opened.
 */
export function openExternalLink(url: string): boolean {
  if (isTelegramRuntime()) {
    const opened = isTelegramLink(url)
      ? safe('openTelegramLink', () => {
          if (!openTelegramLink.isAvailable())
            return false
          openTelegramLink(url)
          return true
        })
      : safe('openLink', () => {
          if (!openLink.isAvailable())
            return false
          openLink(url)
          return true
        })
    if (opened)
      return true
  }
  if (/^https?:/i.test(url)) {
    return !!window.open(url, '_blank', 'noopener,noreferrer')
  }
  window.location.href = url
  return true
}
