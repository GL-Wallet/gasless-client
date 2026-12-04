import { Modal } from '@telegram-apps/telegram-ui'

/**
 * Dimmed backdrop for social sheets. TGUI's default overlay is a wash of the
 * theme background, which reads as "no backdrop" in screenshots and in light
 * theme; Telegram's own sheets dim the page under them.
 */
export const sheetOverlay = <Modal.Overlay className="!bg-black/40" />
