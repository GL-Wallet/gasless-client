import type { ReceiveMethod, ReceiveSource } from '@/shared/constants/routes'
import { useWallet } from '@/entities/wallet'
import { FLAGS, isFlagOn } from '@/shared/config/flags'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { shareURL } from '@/shared/lib/telegram'
import { HubOption } from '@/widgets/wallet-home/ui/hubs/HubOption'
import { Section } from '@telegram-apps/telegram-ui'
import { ArrowLeftRight, Building2, CreditCard, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'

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
 * "How do you want to get USDT?" (Walt ref-11 method hub). Every option goes
 * straight to the address page with that method's steps; there is one chain,
 * so there is no token or network step. "Ask a friend" opens the payment
 * request when that flow is on, else shares the address in Telegram first.
 * Used by the Home Receive sheet and by the /receive page.
 */
export function ReceiveMethods({ source, back, depth, onPick }: {
  source: ReceiveSource
  /** 2 when shown on the /receive page (one history entry between the origin and the address page). */
  depth?: 1 | 2
  /** Where "Done" returns after a deposit (default: the page this opens from). */
  back?: string
  /** Called before navigating (the sheet closes itself here). */
  onPick?: () => void
}) {
  const { t } = useTranslation()
  const wallet = useWallet()
  const requests = isFlagOn('socialPayments') || FLAGS.paymentRequests

  const go = (method: ReceiveMethod) => {
    track('receive_method_chosen', { method, source })
    const to = receivePath(source, { method, back, depth })
    onPick?.()
    navigateForward(to)
  }

  const options: { method: ReceiveMethod, tone: 'blue' | 'green' | 'purple' | 'orange', icon: React.ReactNode, title: string, subtitle: string, onClick: () => void }[] = [
    {
      method: 'exchange',
      tone: 'blue',
      icon: <Building2 />,
      title: t('receive.method.exchange', 'From an exchange'),
      subtitle: t('receive.method.exchangeSub', 'Binance, Bybit, OKX and others · about 1 min'),
      onClick: () => go('exchange'),
    },
    {
      method: 'wallet',
      tone: 'green',
      icon: <ArrowLeftRight />,
      title: t('receive.method.wallet', 'From another wallet'),
      subtitle: t('receive.method.walletSub', 'Trust Wallet, TronLink and others · on TRON'),
      onClick: () => go('wallet'),
    },
    {
      method: 'friend',
      tone: 'purple',
      icon: <Users />,
      title: t('receive.method.friend', 'Ask a friend'),
      subtitle: requests
        ? t('receive.method.friendRequestSub', 'Send a request in Telegram')
        : t('receive.method.friendSub', 'Share your address in Telegram'),
      onClick: () => {
        if (requests) {
          onPick?.()
          navigateForward(ROUTES.PAYMENT_REQUEST)
          return
        }
        if (wallet)
          shareAddressWithFriend(wallet.address, t('receive.friend.shareText', 'Send me USDT on TRON (TRC-20) to this address:'))
        go('friend')
      },
    },
    {
      method: 'buy',
      tone: 'orange',
      icon: <CreditCard />,
      title: t('receive.method.buy', 'Buy USDT'),
      subtitle: t('receive.method.buySub', 'On an exchange or P2P, then withdraw here'),
      onClick: () => go('buy'),
    },
  ]

  return (
    <Section className="walt-row-58">
      {options.map(o => (
        <HubOption key={o.method} tone={o.tone} icon={o.icon} title={o.title} subtitle={o.subtitle} onClick={o.onClick} />
      ))}
    </Section>
  )
}
