/**
 * What the last Send was (amount, token, recipient), for the result page's
 * summary line. Display only: the result page still takes its status from the
 * URL and the outcome model. Kept in sessionStorage so a reload of the result
 * page still shows it; ignored after 15 minutes.
 */
export interface SendSummary {
  amountText: string
  token: 'USDT' | 'TRX'
  address: string
  label?: string
  at: number
}

const KEY = 'send:last-summary'
const FRESH_FOR_MS = 15 * 60_000

export function rememberSendSummary(summary: Omit<SendSummary, 'at'>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...summary, at: Date.now() }))
  }
  catch {
    // No storage: the result page shows no summary line.
  }
}

export function getSendSummary(token?: string): SendSummary | undefined {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw)
      return undefined
    const s = JSON.parse(raw) as SendSummary
    if (Date.now() - s.at > FRESH_FOR_MS || (token && s.token !== token))
      return undefined
    return s
  }
  catch {
    return undefined
  }
}
