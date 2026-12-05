import type { ReceiveMethod, ReceiveSource } from '@/shared/constants/routes'
import { Section } from '@telegram-apps/telegram-ui'
import { ArrowLeftRight, Building2, CreditCard, Link2, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LINKS } from '@/shared/config/links'
import { receivePath } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { HubOption } from '@/widgets/wallet-home/ui/hubs/HubOption'
import { requestLinksOn, useAskFriend } from './ask-friend'

/**
 * "How do you want to get USDT?" (Walt ref-11 method hub). Each way in has its
 * own screen: "Request via link" (first, in its own card) opens the payment
 * request form; "From an exchange" the step guide with the exchange's network
 * label; "From another wallet" the address and QR; "Buy USDT" the buy screen.
 * With requests off, "Ask a friend" shares the address in Telegram instead.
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
  const askFriend = useAskFriend()
  const requests = requestLinksOn()

  const go = (method: ReceiveMethod) => {
    track('receive_method_chosen', { method, source })
    const to = receivePath(source, { method, back, depth })
    onPick?.()
    navigateForward(to)
  }
  const friend = () => askFriend({ source, back, depth, onPick })

  const exchange = (
    <HubOption
      key="exchange"
      tone="blue"
      icon={<Building2 />}
      title={t('receive.method.exchange', 'From an exchange')}
      subtitle={t('receive.method.exchangeSub', 'Binance, Bybit, OKX and others · about 1 min')}
      onClick={() => go('exchange')}
    />
  )
  const wallet = (
    <HubOption
      key="wallet"
      tone="green"
      icon={<ArrowLeftRight />}
      title={t('receive.method.wallet', 'From another wallet')}
      subtitle={t('receive.method.walletSub', 'Trust Wallet, TronLink and others · on TRON')}
      onClick={() => go('wallet')}
    />
  )
  const buy = (
    <HubOption
      key="buy"
      tone="orange"
      icon={<CreditCard />}
      title={t('receive.method.buy', 'Buy USDT')}
      // The row only sees the static build link; whether a card purchase is actually
      // possible is a server answer (`/buy/config`) that the Buy USDT screen resolves
      // itself. So the copy promises the way in that this build knows about, and the
      // screen never leaves a "coming soon" row as a dead end either way.
      subtitle={LINKS.buy
        ? t('receive.method.buySub', 'On an exchange or P2P, then withdraw here')
        : t('receive.method.buySoonSub', 'Coming soon · get USDT another way for now')}
      onClick={() => go('buy')}
    />
  )

  if (!requests) {
    return (
      <Section className="walt-row-58">
        {[
          exchange,
          wallet,
          <HubOption
            key="friend"
            tone="purple"
            icon={<Users />}
            title={t('receive.method.friend', 'Ask a friend')}
            subtitle={t('receive.method.friendSub', 'Share your address in Telegram')}
            onClick={friend}
          />,
          buy,
        ]}
      </Section>
    )
  }

  return (
    <>
      {/* The way in people miss most: its own card, first. */}
      <Section className="walt-row-58" data-testid="receive-request-link">
        <HubOption
          // No tone: the accent tile, the one accent-coloured option in the list.
          icon={<Link2 />}
          title={t('receive.method.request', 'Request via link')}
          subtitle={t('receive.method.requestSub', 'Send a link: they pay in one tap')}
          badge={t('receive.method.requestBadge', 'New')}
          onClick={friend}
        />
      </Section>
      <Section className="walt-row-58">
        {[exchange, wallet, buy]}
      </Section>
    </>
  )
}
