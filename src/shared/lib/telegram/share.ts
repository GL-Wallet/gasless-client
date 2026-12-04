import {
  openTelegramLink as sdkOpenTelegramLink,
  shareMessage as sdkShareMessage,
  shareURL as sdkShareURL,
} from '@tma.js/sdk-react'
import { safe } from './safe'

/** Opens Telegram's share sheet (t.me/share/url). */
export function shareURL(url: string, text?: string) {
  safe('shareURL', () => sdkShareURL(url, text))
}

/** Spec 003 name for shareURL; kept so ported social code reads the same. */
export const shareUrl = shareURL

/** Opens a t.me link inside Telegram (bot, chat or Mini App direct link). */
export function openTelegramLink(url: string) {
  safe('openTelegramLink', () => sdkOpenTelegramLink(url))
}

export type ShareResult = 'sent' | 'failed' | 'unsupported' | 'unknown'

/** True when this client can share a bot-prepared message (Bot API 8.0+). */
export function canShareMessage(): boolean {
  return safe('shareMessage support', () => sdkShareMessage.isAvailable()) ?? false
}

/**
 * Opens Telegram's "share prepared message" dialog for a message the bot
 * prepared with savePreparedInlineMessage. 'failed' covers a closed dialog.
 */
export async function shareMessage(preparedMessageId: string, timeoutMs = 60_000): Promise<ShareResult> {
  if (!canShareMessage())
    return 'unsupported'
  try {
    await sdkShareMessage(preparedMessageId, { timeout: timeoutMs })
    return 'sent'
  }
  catch (error) {
    if (error instanceof Error && /timeout/i.test(error.name + error.message))
      return 'unknown'
    return 'failed'
  }
}

/**
 * Prefer the bot-prepared rich message; fall back to a plain link share.
 * Never pass secrets here: prepared messages are built on our server.
 */
export async function shareWithFallback(opts: {
  preparedMessageId?: string | null
  url: string
  text?: string
}): Promise<ShareResult> {
  if (opts.preparedMessageId && canShareMessage()) {
    const result = await shareMessage(opts.preparedMessageId)
    if (result !== 'failed' && result !== 'unsupported')
      return result
  }
  shareURL(opts.url, opts.text)
  return 'unknown'
}
