import { axiosInstance } from '@/shared/lib/axios'

/** Response of the backend `GET /buy/config` (fiat on-ramp via Guardarian). */
export interface BuyConfig {
  /** False while no provider is configured on the server: the app keeps its old fallback. */
  available: boolean
  /** The provider asked for a checkout URL; null when none is configured. */
  provider: 'guardarian' | null
  /** ISO 4217 codes the provider takes (upper case). */
  fiats: string[]
  /** Limits of one purchase, in fiat; absent/null when the provider does not state them. */
  minFiat?: number | null
  maxFiat?: number | null
}

export interface BuySessionRequest {
  /** The TRON address the bought USDT is sent to. */
  address: string
  /** ISO 4217 code, upper case; one of `BuyConfig.fiats`. */
  fiat: string
  /** The amount to spend, in fiat. */
  amount: number
}

export interface BuySessionResult {
  /**
   * The provider's checkout page. It carries the provider api_key (and the
   * address), so it is handed to the opener and never logged.
   */
  url: string
}

/**
 * The fiat on-ramp endpoints (buy USDT with a card). The server holds the
 * provider key: the app only asks for a checkout URL and opens it.
 */
export const buyApi = {
  getConfig: async () =>
    (await axiosInstance.get('/buy/config')).data as BuyConfig,
  /** 400 on bad input, 503 when the provider is not configured. */
  createSession: async (data: BuySessionRequest) =>
    (await axiosInstance.post('/buy/session', data)).data as BuySessionResult,
}
