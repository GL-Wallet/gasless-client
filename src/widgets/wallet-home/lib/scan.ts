/** What a scanned QR code holds (Home Scan action, spec 006). */
export type ScanTarget =
  | { kind: 'address', address: string, amount?: string }
  | { kind: 'payLink', url: string }
  | { kind: 'unknown' }

const TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/

/**
 * Accepts a bare TRON address, `tron:<address>?amount=`, or a Gasless payment
 * link (`/pay/<id>` or a `startapp=pay_…` Mini App link). Anything else is unknown.
 */
export function parseScan(raw: string): ScanTarget {
  const text = raw.trim()
  if (TRON_ADDRESS.test(text))
    return { kind: 'address', address: text }

  const uri = /^(?:tron|TRON):(T[1-9A-HJ-NP-Za-km-z]{33})(?:\?(.*))?$/.exec(text)
  if (uri) {
    const amount = new URLSearchParams(uri[2] ?? '').get('amount') ?? undefined
    return { kind: 'address', address: uri[1], amount: amount && /^\d+(?:\.\d+)?$/.test(amount) ? amount : undefined }
  }

  try {
    const url = new URL(text)
    if (/\/pay\/[\w-]+/.test(url.pathname) || url.searchParams.get('startapp')?.startsWith('pay_'))
      return { kind: 'payLink', url: text }
  }
  catch {}
  return { kind: 'unknown' }
}
