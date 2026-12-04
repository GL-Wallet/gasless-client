import { downloadFile as sdkDownloadFile, shareStory as sdkShareStory } from '@tma.js/sdk-react'
import { safe } from './safe'

/** Bot API 8.0 native file download (batch report export). False when unsupported. */
export function canDownloadFile(): boolean {
  return safe('downloadFile support', () => sdkDownloadFile.isAvailable()) ?? false
}

/**
 * Asks Telegram to download `url` as `fileName` (the client shows its own
 * confirm). The URL must be https on our host. Resolves false when the client
 * cannot (callers fall back to an <a download> link).
 */
export async function downloadFile(url: string, fileName: string): Promise<boolean> {
  if (!canDownloadFile())
    return false
  try {
    await sdkDownloadFile(url, fileName)
    return true
  }
  catch {
    return false
  }
}

/** Bot API 7.8 share to story (mobile only). */
export function canShareToStory(): boolean {
  return safe('shareStory support', () => sdkShareStory.isAvailable()) ?? false
}

/**
 * Opens the native story editor with `mediaUrl` (https image/video), an
 * optional caption and a link widget (e.g. the referral link). False when unsupported.
 */
export function shareToStory(mediaUrl: string, opts: { text?: string, widgetLink?: { url: string, name?: string } } = {}): boolean {
  if (!canShareToStory())
    return false
  return safe('shareStory', () => {
    sdkShareStory(mediaUrl, { text: opts.text, widgetLink: opts.widgetLink })
    return true
  }) ?? false
}
