import { amountNumberToUnits } from './amount'

// Requests this device already paid, or may have paid (unknown outcome), so the
// same pay_<id> link cannot be paid twice by accident, even in a new session.
// Device-local: the backend has no paid status per request yet (spec 016 follow-up).
const KEY = 'gasless:paid-requests'
const MAX = 50

export interface PaidRecord {
  txid?: string
  at: number
  /** 'maybe': the broadcast outcome was unknown. */
  status: 'paid' | 'maybe'
}

function read(): Record<string, PaidRecord> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, PaidRecord>
  }
  catch {
    return {}
  }
}

export function findPaidRequest(id: string): PaidRecord | undefined {
  return read()[id]
}

export function forgetPaidRequest(id: string) {
  const all = read()
  delete all[id]
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  }
  catch {}
}

export function rememberPaidRequest(id: string, record: PaidRecord) {
  const entries = Object.entries({ ...read(), [id]: record })
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX)
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(entries)))
  }
  catch {
    // Storage full or blocked: the in-session flow state still blocks a repeat.
  }
}

/**
 * A request amount the app can pay: a positive whole number of base units
 * (at most 6 decimals, exact; 0.1 + 0.2 is refused), within 9 integer digits.
 */
export function isPayableAmount(amount: unknown): amount is number {
  const units = amountNumberToUnits(amount)
  return units !== null && units > 0
}

export function isExpired(request: { expired: boolean, expiresAt?: string }) {
  return request.expired || (!!request.expiresAt && Date.parse(request.expiresAt) <= Date.now())
}
