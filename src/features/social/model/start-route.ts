import type { StartScreen } from './start-param'
import { exchangePath, receivePath, ROUTES } from '@/shared/constants/routes'

export interface StartRouteFlags {
  /** FLAGS.paymentRequests: the Request screen exists only behind it. */
  paymentRequests: boolean
}

/**
 * Where a startapp screen keyword lands: the same screen Home's own buttons
 * open. null = stay on Home ('wallet', or a screen whose feature flag is off).
 * Batch is in-app wallet only; its route guard sends a connected wallet Home.
 */
export function startScreenPath(screen: StartScreen, flags: StartRouteFlags): string | null {
  switch (screen) {
    // Send hub, "A TRON address" (sendPath() without a prefill).
    case 'send': return ROUTES.WALLET_TRANSFER
    // Receive method hub; "back" is Home, where the deep link lands first.
    case 'receive': return receivePath('home', { back: ROUTES.HOME })
    case 'exchange': return exchangePath()
    case 'rewards': return ROUTES.REFERRAL
    case 'activity': return ROUTES.ACTIVITY
    // More > "Payroll and batch transfers".
    case 'payroll': return ROUTES.BATCH
    case 'request': return flags.paymentRequests ? ROUTES.PAYMENT_REQUEST : null
    case 'wallet': return null
  }
}

/**
 * Where a tx_<txid> link lands. The transaction detail is a sheet over the
 * Activity list, built from the loaded history row (no route opens it by txid
 * alone), so the link opens Activity.
 */
export function startTxPath(_txid: string): string {
  return ROUTES.ACTIVITY
}

/** The payer's checkout for a payment request link (startapp=pay_<id>). */
export function payRequestPath(requestId: string): string {
  return ROUTES.PAY_REQUEST_PARAMS.replace(':id', encodeURIComponent(requestId))
}
