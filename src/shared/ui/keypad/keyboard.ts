import type { KeypadDigit, KeypadKey } from './Keypad'

export interface KeyboardLike {
  key: string
  repeat?: boolean
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
}

/**
 * The keypad key a hardware key press means, or null (not ours: let the
 * browser have it). Digits (top row and numpad), "," / "." when the pad has
 * a decimal key, Backspace. A held digit does not auto-repeat (one press,
 * one digit, as on the on-screen pad); a held Backspace does.
 */
export function keypadKeyFromKeyboard(e: KeyboardLike, hasDecimal: boolean): KeypadKey | null {
  if (e.metaKey || e.ctrlKey || e.altKey)
    return null
  if (/^\d$/.test(e.key))
    return e.repeat ? null : e.key as KeypadDigit
  if ((e.key === '.' || e.key === ',') && hasDecimal)
    return e.repeat ? null : 'decimal'
  if (e.key === 'Backspace')
    return 'backspace'
  return null
}

/**
 * True while a dialog (modal, sheet, alert) that does not contain the keypad
 * is open: digits typed then belong to the dialog, never to the PIN behind it.
 */
export function isCoveredByDialog(keypad: Element | null, doc: Pick<Document, 'querySelectorAll'> = document): boolean {
  const dialogs = doc.querySelectorAll('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')
  for (const dialog of Array.from(dialogs)) {
    if (!keypad || !dialog.contains(keypad))
      return true
  }
  return false
}
