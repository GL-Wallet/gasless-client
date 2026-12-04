import type { KeypadKey } from '@/shared/ui/keypad'
import type { KeyboardLike } from '@/shared/ui/keypad/keyboard'
import { keypadKeyFromKeyboard } from '@/shared/ui/keypad/keyboard'
import { applyKey, normalizeAmount } from '../../transfer/model/amount'

export type ExchangeToken = 'USDT' | 'TRX'

/** Decimals each token can carry on chain (both are 6 on TRON). */
export const EXCHANGE_DECIMALS: Record<ExchangeToken, number> = { USDT: 6, TRX: 6 }

/**
 * The Exchange "You pay" amount uses the Send amount model: the canonical
 * string ("12.5") changes only through keypad keys, so letters or a second
 * separator can never be rendered.
 */
export function exchangeKey(value: string, key: KeypadKey, token: ExchangeToken) {
  return applyKey(value, key, EXCHANGE_DECIMALS[token])
}

/** A hardware key press: digits, "." / ",", Backspace; anything else (letters) is refused (null). */
export function exchangeKeyboard(value: string, e: KeyboardLike, token: ExchangeToken) {
  const key = keypadKeyFromKeyboard(e, true)
  return key ? exchangeKey(value, key, token) : null
}

/** Pasted text: the amount it means in canonical form, or null (letters, too many decimals). */
export function exchangePaste(text: string, token: ExchangeToken): string | null {
  const value = normalizeAmount(text, EXCHANGE_DECIMALS[token])
  return value && Number(value) > 0 ? value : null
}
