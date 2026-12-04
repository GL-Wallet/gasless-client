/**
 * External links shown in More and on Rewards. Each comes from the build env;
 * a row whose link is not configured is not shown (never a dead row).
 */
export const LINKS = {
  support: import.meta.env.VITE_SUPPORT_URL as string | undefined,
  faq: import.meta.env.VITE_FAQ_URL as string | undefined,
  news: import.meta.env.VITE_NEWS_URL as string | undefined,
  terms: import.meta.env.VITE_TERMS_URL as string | undefined,
  privacy: import.meta.env.VITE_PRIVACY_URL as string | undefined,
  /** Receive ▸ Buy USDT: an external "where to buy" page (no custodial claims). */
  buy: import.meta.env.VITE_BUY_URL as string | undefined,
  referralTerms: (import.meta.env.VITE_REFERRAL_TERMS_URL ?? import.meta.env.VITE_TERMS_URL) as string | undefined,
}

export type LinkName = keyof typeof LINKS
