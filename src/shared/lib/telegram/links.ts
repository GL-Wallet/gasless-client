import { openLink } from '@tma.js/sdk-react'
import { safe } from './safe'

/** Opens an external page (terms, privacy) in Telegram's in-app browser; a new tab outside Telegram. */
export function openExternalLink(url: string) {
  const opened = safe('openLink', () => {
    if (!openLink.isAvailable())
      return false
    openLink(url)
    return true
  })
  if (!opened)
    window.open(url, '_blank', 'noopener,noreferrer')
}
