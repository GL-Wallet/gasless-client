import type { ReceiveSource } from '@/shared/constants/routes'
import { useTranslation } from 'react-i18next'
import { useWallet } from '@/entities/wallet'
import { SHIPPED } from '@/shared/config/features'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { shareURL } from '@/shared/lib/telegram'

/** The app's own link for a friend who has no wallet yet (empty in local builds). */
const APP_LINK = (import.meta.env.VITE_APP_SHARE_LINK as string | undefined) || ''

/**
 * Share the address in Telegram for a friend to pay into: the address in the
 * text (that is what the friend pastes) plus the app link when there is one.
 */
export function shareAddressWithFriend(address: string, text: string) {
  shareURL(APP_LINK || address, APP_LINK ? `${text}\n${address}` : text)
}

/**
 * True when "Request via link" exists: the /request route is registered only
 * behind SHIPPED.paymentRequests (read once at startup, so it matches the router).
 */
export function requestLinksOn(): boolean {
  return SHIPPED.paymentRequests
}

/**
 * "Ask a friend": the payment request form (a link with the amount and note)
 * when requests are on; else the old way, share the address in Telegram and
 * open the address page with the friend steps.
 */
export function useAskFriend() {
  const { t } = useTranslation()
  const wallet = useWallet()
  // replace: open the friend page in place of the current one (from Buy USDT), so "Done" still returns to the origin.
  return (opts: { source: ReceiveSource, back?: string, depth?: 1 | 2, onPick?: () => void, replace?: boolean }) => {
    if (requestLinksOn()) {
      track('receive_method_chosen', { method: 'request', source: opts.source })
      opts.onPick?.()
      navigateForward(ROUTES.PAYMENT_REQUEST)
      return
    }
    track('receive_method_chosen', { method: 'friend', source: opts.source })
    if (wallet)
      shareAddressWithFriend(wallet.address, t('receive.friend.shareText', 'Send me USDT on TRON (TRC-20) to this address:'))
    opts.onPick?.()
    navigateForward(receivePath(opts.source, { method: 'friend', back: opts.back, depth: opts.depth }), { replace: opts.replace })
  }
}
