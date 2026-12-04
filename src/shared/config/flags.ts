/**
 * Feature flags for screens whose code lands from other branches (spec 006,
 * "Feature IA in the new UI"). Off by default. Turn one on with the build env
 * (VITE_FLAG_<NAME>=1) or, for QA on a device, localStorage `flag.<name>` = '1'.
 * A flag on before its branch merges shows a "Soon" placeholder in its slot.
 */
export type FlagName =
  | 'socialPayments' // payment requests, checks, @username, contacts (proto/social-payments)
  | 'ownWallet' // connect TronLink / WalletConnect (proto/own-wallet)
  | 'v2Fees' // fee in USDT, fee credits (feat/v2-api)
  | 'paymentLinks' // /pay/<id>, web send
  | 'promoCodes' // promo codes on the Rewards tab (no backend yet)

const ENV: Record<FlagName, string | undefined> = {
  socialPayments: import.meta.env.VITE_FLAG_SOCIAL_PAYMENTS,
  ownWallet: import.meta.env.VITE_FLAG_OWN_WALLET,
  v2Fees: import.meta.env.VITE_FLAG_V2_FEES,
  paymentLinks: import.meta.env.VITE_FLAG_PAYMENT_LINKS,
  promoCodes: import.meta.env.VITE_FLAG_PROMO_CODES,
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
