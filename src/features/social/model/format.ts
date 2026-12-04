import { TRONSCAN_BASE_URL } from '@/kernel/tron/config'

export function shortAddress(address: string, head = 6, tail = 4): string {
  if (!address || address.length <= head + tail + 1)
    return address
  return `${address.slice(0, head)}…${address.slice(-tail)}`
}

/** Round to USDT precision (6 decimals). Signers must still Math.round(amount * 1e6). */
export function toUsdtUnits(amount: number): number {
  return Math.round(amount * 1e6) / 1e6
}

const USERNAME_RE = /^@(\w{4,32})$/

/** "@Bob_1" -> "bob_1"; anything else -> null. */
export function parseUsername(input: string): string | null {
  const m = USERNAME_RE.exec(input.trim())
  return m ? m[1].toLowerCase() : null
}

/** Tronscan page of an address on the app's network. */
export function tronscanAddressLink(address: string): string {
  return `${TRONSCAN_BASE_URL}/#/address/${address}`
}
