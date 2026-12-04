// Social amounts (requests, checks) use Send's integer base-unit rules
// (transfer/model/amount.ts): typed text is validated as text, every
// comparison runs on integer units, and the API/signer number is built from
// the canonical string. No float parsing here.
import { numberToUnits, toSignerAmount, toUnits, unitsToAmount } from '@/features/wallet-actions/transfer/model/amount'

export { amountNumberToUnits, normalizeTypedAmount, numberToUnits } from '@/features/wallet-actions/transfer/model/amount'

/** 1 USDT in base units. */
export const USDT_UNIT = 1_000_000

/** Base units of a typed amount ("12.5", "0.", "" -> 0). */
export function amountTextToUnits(text: string): number {
  return toUnits(text.endsWith('.') ? text.slice(0, -1) : text)
}

/** The number the API and the signer take, from exact units (1005000 -> 1.005). */
export function unitsToApiAmount(units: number): number {
  return toSignerAmount(unitsToAmount(units))
}

/** Preset text for "Max": the whole balance, exact (no float flooring). */
export function balancePresetText(balance: number): string {
  return unitsToAmount(numberToUnits(balance))
}
