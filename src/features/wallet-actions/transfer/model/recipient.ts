/**
 * Recipient input and scanned payloads (pure, unit-tested in recipient.test.ts).
 * Shared contract for Home "Scan" and "Quick send" (see openspec/specs/send-flow/spec.md).
 */
import { isTronAddress } from '@/shared/lib/tron-address'
import { normalizeLinkAmount } from './amount'

const TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/
/** Telegram usernames: 4–32 of letters, digits, underscore (lookup rule from spec 003). */
const USERNAME = /^@(\w{4,32})$/
/** Payment request ids (spec 003): pay_<10 base62>. */
const PAY_ID = /^pay_([0-9A-Za-z]{10})$/

/** Format check only (base58 alphabet, T prefix, 34 chars). The checksum is TronWeb.isAddress. */
export function looksLikeTronAddress(value: string): boolean {
  return TRON_ADDRESS.test(value)
}

/** Format plus base58check checksum (the same rule Send applies before it enables Continue). */
export function isValidTronAddress(value: string): boolean {
  return looksLikeTronAddress(value) && isTronAddress(value)
}

/** Clipboard text worth offering as "Paste T…": a checksum-valid address that is not ours. */
export function pasteCandidate(text: string | null | undefined, ownAddress?: string): string | null {
  const value = (text ?? '').trim()
  if (!isValidTronAddress(value) || value === ownAddress)
    return null
  return value
}

/** "@Bob_1" -> "bob_1"; anything else -> null. Same rule as spec 003 parseUsername. */
export function parseUsername(input: string): string | null {
  const m = USERNAME.exec(input.trim())
  return m ? m[1].toLowerCase() : null
}

/** "TXYZo…kAeBf" style: head and tail so people can compare both ends. */
export function shortAddress(address: string, head = 4, tail = 4): string {
  if (!address || address.length <= head + tail + 1)
    return address
  return `${address.slice(0, head)}…${address.slice(-tail)}`
}

export type ScanPayload
  /** A TRON address, optionally with an amount (tron:<address>?amount=12.5). */
  = | { kind: 'address', address: string, amount?: string, token?: 'USDT' | 'TRX' }
  /** A Gasless payment request link. The pay sheet belongs to the social slice. */
    | { kind: 'payLink', id: string }
    | { kind: 'username', username: string }
    | { kind: 'unknown', raw: string }

function readPayId(url: URL): string | undefined {
  const start = url.searchParams.get('startapp') ?? url.searchParams.get('start') ?? ''
  const fromStart = PAY_ID.exec(start)?.[1]
  if (fromStart)
    return fromStart
  // Web payment links: https://<host>/pay/<id> (flag paymentLinks).
  const m = /\/pay\/([0-9A-Za-z]{10})\/?$/.exec(url.pathname)
  return m?.[1]
}

/**
 * Classifies a scanned or pasted text. Accepts:
 * - a bare TRON address (spaces trimmed);
 * - `tron:<address>?amount=<n>&token=USDT` (amount must be a valid 6-decimal number);
 * - a Gasless pay link: `https://t.me/<bot>/<app>?startapp=pay_<id>` or `…/pay/<id>`;
 * - `@username`.
 * Anything else is `unknown`, never guessed.
 */
export function parseScanPayload(raw: string): ScanPayload {
  const text = raw.trim()
  if (looksLikeTronAddress(text))
    return { kind: 'address', address: text }

  const username = parseUsername(text)
  if (username)
    return { kind: 'username', username }

  // Scheme is case-insensitive, the base58 address is not.
  const uri = /^tron:(?:\/\/)?(T[1-9A-HJ-NP-Za-km-z]{33})(?:\?(.*))?$/.exec(text.replace(/^tron:/i, 'tron:'))
  if (uri) {
    const params = new URLSearchParams(uri[2] ?? '')
    const amount = normalizeLinkAmount(params.get('amount') ?? '') ?? undefined
    const tokenParam = (params.get('token') ?? '').toUpperCase()
    const token = tokenParam === 'USDT' || tokenParam === 'TRX' ? tokenParam : undefined
    return { kind: 'address', address: uri[1], ...(amount && amount !== '0' && { amount }), ...(token && { token }) }
  }

  if (/^https?:\/\//i.test(text)) {
    try {
      const id = readPayId(new URL(text))
      if (id)
        return { kind: 'payLink', id }
    }
    catch {
      // Not a URL after all.
    }
  }
  return { kind: 'unknown', raw: text }
}
