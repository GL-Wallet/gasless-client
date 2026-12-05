/**
 * Feature availability, in code (owner 2026-12-05: "drop all flags from code").
 *
 * There is no build env, no localStorage and no per-feature VITE_* switch any more:
 * the app always builds one product. Turning something on or off is a code change
 * with a review, which is the point — the old flags could silently differ between
 * a build and a device (`localStorage flag.x`), which is how staging ended up
 * running a half-on social UI.
 *
 * SHIPPED is what users get today. PREVIEW is work that is not finished (it needs a
 * backend, a provider key or its own spec); it must stay false until it ships.
 */
export const SHIPPED = {
  socialPayments: true,
  paymentRequests: true,
  receipts: true,
  addressBook: true,
  sendToUsername: true,
  checks: true,
  /** "Remind me monthly" after paying: needs bot reminders, not built. */
  payReminders: false,
} as const

export const PREVIEW = {
  /** Connect TronLink/WalletConnect: needs VITE_WC_PROJECT_ID in every deployment. */
  ownWallet: false,
  /** Fee paid in USDT instead of TRX: needs the v2 fee API. */
  v2Fees: false,
  /** /pay/<id> links and web send. */
  paymentLinks: false,
  /** Promo codes on Rewards: no backend yet. */
  promoCodes: false,
} as const

/** True while the network fee is paid in TRX (the day v2 fees ship, this flips). */
export function feeIsInTrx(): boolean {
  return !PREVIEW.v2Fees
}
