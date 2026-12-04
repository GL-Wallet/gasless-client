import { shareURL as sdkShareURL } from '@tma.js/sdk-react'
import { safe } from './safe'

/** Opens Telegram's share sheet (t.me/share/url). */
export function shareURL(url: string, text?: string) {
  safe('shareURL', () => sdkShareURL(url, text))
}
