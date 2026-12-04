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
  /** The fee this send paid, in TRX (from the confirmed quote). */
  fee?: number
  /** The recipient held no USDT yet (the relay charged its new-recipient fee). */
  newRecipient?: boolean
  at: number
}

/**
 * The usual fee for this send: the plain TRON network fee from /fees/range
 * (chain parameters, computed by the backend) for the SAME kind of recipient:
 * networkMinFee to an active one, networkMaxFee to a new one. Undefined when an
 * older backend sends none: then nothing is claimed.
 */
export function usualUsdtFeeTrx(range: { networkMinFee?: number, networkMaxFee?: number } | undefined, newRecipient: boolean): number | undefined {
  const usual = newRecipient ? range?.networkMaxFee : range?.networkMinFee
  return usual !== undefined && Number.isFinite(usual) && usual > 0 ? usual : undefined
}

/**
 * The relay charges its minFee for an active recipient and more (up to maxFee)
 * for a new one: a fee above minFee means a new recipient. Unknown range: active,
 * the smaller comparison, so the saving is never overstated.
 */
export function isNewUsdtRecipient(relayFee: number | undefined, minFee: number | undefined): boolean {
  return relayFee !== undefined && minFee !== undefined && relayFee > minFee
}

/**
 * "You saved ≈ $X" for a confirmed USDT send: the usual fee minus ours, in USD.
 * Undefined when the fee, the usual fee or the TRX price is unknown, or when the
 * usual fee is not above ours (an old backend echoing its own fee).
 */
export function feeSavingUsd(fee: number | undefined, usdPerTrx: number | undefined, usual: number | undefined): number | undefined {
  if (fee === undefined || !Number.isFinite(fee) || fee < 0 || !usdPerTrx || usdPerTrx <= 0 || usual === undefined || usual <= fee)
    return undefined
  const saved = (usual - fee) * usdPerTrx
  return saved >= 0.01 ? Math.round(saved * 100) / 100 : undefined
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
