const MAX_DECIMALS = 6

/**
 * "12,5" and "12.5" both become "12.5"; anything that is not a number with at
 * most 6 decimals is refused (the field keeps its previous value).
 */
export function normalizeAmountInput(raw: string): string | null {
  const value = raw.replace(',', '.').replace(/\s/g, '')
  if (value === '')
    return ''
  if (!/^\d{0,9}(?:\.\d{0,6})?$/.test(value))
    return null
  // "007" -> "7", but keep "0." while typing.
  return value.replace(/^0+(?=\d)/, '')
}

export function parseAmount(value: string): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n * 10 ** MAX_DECIMALS) / 10 ** MAX_DECIMALS : 0
}
