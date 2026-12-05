/**
 * Feature flags for screens whose code lands from other branches (spec 006,
 * "Feature IA in the new UI"). Off by default. Turn one on with the build env
 * (VITE_FLAG_<NAME>=1) or, for QA on a device, localStorage `flag.<name>` = '1'.
 * A flag on before its branch merges shows a "Soon" placeholder in its slot.
 */
export type FlagName
  = | 'socialPayments' // payment requests, checks, @username, contacts (proto/social-payments)
    | 'ownWallet' // connect TronLink / WalletConnect (proto/own-wallet)
    | 'v2Fees' // fee in USDT, fee credits (feat/v2-api)
    | 'paymentLinks' // /pay/<id>, web send
    | 'scheduledPayments' // payment reminders on Home (needs its own spec)
    | 'promoCodes' // promo codes on the Rewards tab (no backend yet)
    | 'stickers' // Telegram animated emoji on result states (proto/visual, approval pending; on in dev:mock)

const ENV: Record<FlagName, string | undefined> = {
  socialPayments: import.meta.env.VITE_FLAG_SOCIAL_PAYMENTS,
  ownWallet: import.meta.env.VITE_FLAG_OWN_WALLET,
  v2Fees: import.meta.env.VITE_FLAG_V2_FEES,
  paymentLinks: import.meta.env.VITE_FLAG_PAYMENT_LINKS,
  scheduledPayments: import.meta.env.VITE_FLAG_SCHEDULED_PAYMENTS,
  promoCodes: import.meta.env.VITE_FLAG_PROMO_CODES,
  stickers: import.meta.env.VITE_FLAG_STICKERS,
}

/**
 * True while the network fee is paid in TRX. With v2 fees (fee in USDT) the app
 * shows no TRX prompts: no "Get TRX" notice, no TRX fee lines (spec 006).
 */
export function feeIsInTrx(): boolean {
  return !isFlagOn('v2Fees')
}

export function isFlagOn(name: FlagName): boolean {
  if (ENV[name] === '1' || ENV[name] === 'true')
    return true
  try {
    return localStorage.getItem(`flag.${name}`) === '1'
  }
  catch {
    return false
  }
}
/**
 * Social payments (spec 003, redesign spec 016): one VITE_FF_* build flag per
 * feature, all off by default. The socialPayments umbrella above turns all of
 * them on (build env VITE_FLAG_SOCIAL_PAYMENTS or, for QA on a device,
 * localStorage `flag.socialPayments` = '1'). Read once at startup.
 */
function on(value: unknown): boolean {
  return value === '1' || value === 'true'
}

const SOCIAL = isFlagOn('socialPayments')

export const FLAGS = {
  paymentRequests: SOCIAL || on(import.meta.env.VITE_FF_PAYMENT_REQUESTS),
  receipts: SOCIAL || on(import.meta.env.VITE_FF_RECEIPTS),
  addressBook: SOCIAL || on(import.meta.env.VITE_FF_ADDRESS_BOOK),
  sendToUsername: SOCIAL || on(import.meta.env.VITE_FF_SEND_TO_USERNAME),
  checks: SOCIAL || on(import.meta.env.VITE_FF_CHECKS),
  /** "Remind me monthly" after paying a request. Off even with the umbrella: needs its own spec (bot reminders). */
  payReminders: on(import.meta.env.VITE_FF_PAY_REMINDERS),
} as const

export type FeatureFlag = keyof typeof FLAGS
