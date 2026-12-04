/**
 * How each exchange names the TRON network on its Withdraw screen. Brand UI
 * strings, so not translated. Exchanges rename networks now and then, so each
 * label keeps both "TRC20" and "TRON" to match either wording.
 */
export const EXCHANGE_NETWORK = {
  binance: 'Tron (TRC20)',
  bybit: 'TRC20 (TRON)',
  okx: 'USDT-TRC20 (TRON)',
  other: 'TRON (TRC20)',
} as const
