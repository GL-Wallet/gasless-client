import type { ReceiveSource } from '@/shared/constants/routes'
import { Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Building2, CreditCard, ExternalLink, Link2, Users } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { LINKS } from '@/shared/config/links'
import { receivePath } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { openExternalLink } from '@/shared/lib/telegram'
import { IconTile } from '@/shared/ui/icon-tile'
import { NavCell } from '@/shared/ui/walt'
import { requestLinksOn, useAskFriend } from '@/widgets/receive-methods'
import { HubOption } from '@/widgets/wallet-home/ui/hubs/HubOption'
import './receive-life.css'

const SOURCES: ReceiveSource[] = ['home', 'empty_state', 'asset']

/**
 * Receive ▸ Buy USDT with no buy provider behind it: say so plainly, and offer
 * the two ways in that work today, a request link to a friend and a withdrawal
 * from an exchange.
 *
 * Still the honest fallback for `BuyUsdtPage`, which renders it when the server
 * answers that no provider is configured (or when a purchase finds none). Pass
 * `embedded` there so the page does not count a second `receive_viewed` and so
 * its one line of copy names the card flow it is standing in for.
 */
export function BuySoonPage({ embedded, title, lead }: {
  /** Rendered by BuyUsdtPage, which already tracked the view. */
  embedded?: boolean
  /** Replaces the "coming soon" headline (the buy screen's unavailable copy). */
  title?: string
  /** Replaces the "coming soon" line. */
  lead?: string
}) {
  const { t } = useTranslation()
  const query = new URLSearchParams(useSearch())
  const source = SOURCES.find(s => s === query.get('source')) ?? 'home'
  const back = query.get('back') ?? undefined
  const depth = query.get('depth') === '2' ? 2 : 1
  const askFriend = useAskFriend()
  const requests = requestLinksOn()

  useEffect(() => {
    if (!embedded)
      track('receive_viewed', { source, method: 'buy' })
  }, [source, embedded])

  return (
    <div className="rl-page flex w-full flex-col gap-6 [&>*]:shrink-0" data-testid="buy-soon">
      <header className="relative flex flex-col items-center gap-4 pt-6 text-center">
        <span aria-hidden className="rl-ambient" />
        <IconTile tone="orange" size="l" className="!size-16 !rounded-full [&_svg]:!size-8"><CreditCard /></IconTile>
        <div className="flex flex-col gap-2">
          <Title level="1" weight="1" Component="h1" className="text-ds-text">
            {title ?? t('receive.buy.soonTitle', 'Buying in Gasless is coming soon')}
          </Title>
          <Text Component="p" className="mx-auto max-w-80 text-ds-text-secondary">
            {lead ?? t('receive.buy.soonText', 'You can\'t pay by card here yet. Until then, get USDT one of these ways.')}
          </Text>
        </div>
      </header>

      <Section className="walt-row-58">
        {[
          <HubOption
            key="friend"
            tone="purple"
            icon={requests ? <Link2 /> : <Users />}
            title={requests ? t('receive.method.request', 'Request via link') : t('receive.method.friend', 'Ask a friend')}
            subtitle={requests
              ? t('receive.buy.friendSub', 'Ask a friend who has USDT to send it')
              : t('receive.method.friendSub', 'Share your address in Telegram')}
            onClick={() => askFriend({ source, back, depth, replace: true })}
          />,
          <HubOption
            key="exchange"
            tone="blue"
            icon={<Building2 />}
            title={t('receive.method.exchange', 'From an exchange')}
            subtitle={t('receive.buy.exchangeSub', 'Buy on Binance, Bybit or OKX, then withdraw here')}
            // The same place in history: "Done" after the deposit still returns to the origin.
            onClick={() => navigateForward(receivePath(source, { method: 'exchange', back, depth }), { replace: true })}
          />,
        ]}
      </Section>

      <Subheadline level="2" Component="p" className="px-4 text-center text-ds-text-secondary">
        {t('receive.buy.soonNote', 'Gasless does not sell crypto yet. Use a friend or an exchange you trust.')}
      </Subheadline>

      {/* The build still sets VITE_BUY_URL: that page is where "where to buy" lives until
          a provider answers. Never shown next to a working card flow. */}
      {LINKS.buy && (
        <Section>
          <NavCell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<span aria-hidden className="walt-number"><ExternalLink className="size-[18px]" /></span>}
            onClick={() => openExternalLink(LINKS.buy!)}
          >
            <span className="text-ds-link">{t('receive.steps.whereToBuy', 'Where to buy USDT')}</span>
          </NavCell>
        </Section>
      )}
    </div>
  )
}
