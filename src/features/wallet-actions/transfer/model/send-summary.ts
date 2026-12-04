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
  at: number
}

/**
 * What a typical wallet charges for one USDT TRC-20 transfer when the sender has
 * no energy: the network burns ~13–27 TRX (65k–131k energy at 210 sun; TRON
 * energy price and USDT transfer energy, tronscan.org/#/data/resource and
 * developers.tron.network "Resource model"). We use the conservative 13 so the
 * "You saved" line never overstates the saving.
 */
export const TYPICAL_USDT_TRANSFER_FEE_TRX = 13

/**
 * "You saved ≈ $X" for a confirmed USDT send: the typical fee minus ours, in USD.
 * Undefined when the fee or the TRX price is unknown, or there is no saving.
 */
export function feeSavingUsd(fee: number | undefined, usdPerTrx: number | undefined): number | undefined {
  if (fee === undefined || !Number.isFinite(fee) || fee < 0 || !usdPerTrx || usdPerTrx <= 0)
    return undefined
  const saved = (TYPICAL_USDT_TRANSFER_FEE_TRX - fee) * usdPerTrx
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
