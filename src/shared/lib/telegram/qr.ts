import { qrScanner } from '@tma.js/sdk-react'

/**
 * Opens the native QR scanner and resolves with the first scanned text, or
 * undefined when the user closes it. Same contract as 1.x `initQRScanner().open()`.
 * Throws when the scanner is unsupported, as 1.x did; callers already catch.
 */
export async function scanQrCode(text?: string): Promise<string | undefined> {
  return qrScanner.capture({ text, capture: () => true })
}
