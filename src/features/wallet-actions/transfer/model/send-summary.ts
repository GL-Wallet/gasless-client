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
 * The usual network fee for one USDT TRC-20 transfer when the sender has no
 * energy, for the SAME kind of recipient (owner 2026-12-04: real numbers):
 * energy x the energy price + bandwidth.
 * - Energy: ~64,285 to a wallet that already holds USDT, ~130,285 to one that
 *   holds none (the contract writes a new storage slot). TRON "Resource model",
 *   developers.tron.network, and tronscan.org/#/data/resource.
 * - Energy price: 100 sun (chain parameter getEnergyFee, since the 2024
 *   proposal; /wallet/getchainparameters).
 * - Bandwidth: ~345 bytes burnt at 1,000 sun = 0.345 TRX.
 * Active: 6.43 + 0.345 ≈ 6.8 TRX. New: 13.03 + 0.345 ≈ 13.4 TRX.
 */
export const USDT_ENERGY_ACTIVE = 64_285
export const USDT_ENERGY_NEW = 130_285
export const ENERGY_PRICE_SUN = 100
export const BANDWIDTH_BURN_TRX = 0.345

export function usualUsdtFeeTrx(newRecipient: boolean): number {
  const energy = newRecipient ? USDT_ENERGY_NEW : USDT_ENERGY_ACTIVE
  return Math.round((energy * ENERGY_PRICE_SUN / 1e6 + BANDWIDTH_BURN_TRX) * 100) / 100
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
 * "You saved ≈ $X" for a confirmed USDT send: the usual fee for this kind of
 * recipient minus ours, in USD. Undefined when the fee or the TRX price is
 * unknown, or there is no saving.
 */
export function feeSavingUsd(fee: number | undefined, usdPerTrx: number | undefined, newRecipient = false): number | undefined {
  if (fee === undefined || !Number.isFinite(fee) || fee < 0 || !usdPerTrx || usdPerTrx <= 0)
    return undefined
  const saved = (usualUsdtFeeTrx(newRecipient) - fee) * usdPerTrx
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
