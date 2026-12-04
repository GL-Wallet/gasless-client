// Pure fee math for checks, all in integer sun (1 TRX = 1e6 sun). Float TRX
// comparisons stranded checks (3.4 + 0.7 = 4.1000000000000005 > 4.1).

/** Sun kept for bandwidth on top of the relay fee (2 txs, ~700 bytes). */
export const BANDWIDTH_RESERVE_SUN = 700_000
/** TRX burned by the network to create (activate) a new account. */
export const ACTIVATION_SUN = 1_100_000
/** Extra on the claim reserve so a later fee increase does not strand the check. */
const RESERVE_MARGIN = 1.25

export function trxToSun(trx: number): number {
  return Math.round(trx * 1e6)
}

/** Sun a sweep needs for a relay fee of `feeTrx`. */
export function sweepNeedSun(feeTrx: number): number {
  return trxToSun(feeTrx) + BANDWIDTH_RESERVE_SUN
}

/**
 * TRX the sender pays to create a check of any amount:
 *  - moved into the check: claim relay fee (worst case: empty recipient)
 *    + bandwidth, times a 25% margin; recoverable by reclaim
 *  - account activation (burned)
 *  - relay fee for funding the check with USDT (empty recipient, higher fee)
 */
export function checkCostTrx(emptyRecipientFee: number) {
  const reserveSun = Math.ceil(sweepNeedSun(emptyRecipientFee) * RESERVE_MARGIN)
  const totalSun = reserveSun + ACTIVATION_SUN + sweepNeedSun(emptyRecipientFee)
  return { reserveSun, totalSun, reserve: reserveSun / 1e6, total: totalSun / 1e6 }
}
