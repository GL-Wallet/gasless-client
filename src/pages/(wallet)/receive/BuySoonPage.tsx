import type { ReceiveSource } from '@/shared/constants/routes'
import { receivePath } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward } from '@/shared/lib/motion'
import { IconTile } from '@/shared/ui/icon-tile'
import { requestLinksOn, useAskFriend } from '@/widgets/receive-methods'
import { HubOption } from '@/widgets/wallet-home/ui/hubs/HubOption'
import { Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Building2, CreditCard, Link2, Users } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import './receive-life.css'

const SOURCES: ReceiveSource[] = ['home', 'empty_state', 'asset']

/**
 * Receive ▸ Buy USDT while no buy provider is configured (VITE_BUY_URL empty,
 * an owner TODO): say so plainly, and offer the two ways in that work today,
 * a request link to a friend and a withdrawal from an exchange.
 */
export function BuySoonPage() {
  const { t } = useTranslation()
  const query = new URLSearchParams(useSearch())
  const source = SOURCES.find(s => s === query.get('source')) ?? 'home'
  const back = query.get('back') ?? undefined
  const depth = query.get('depth') === '2' ? 2 : 1
  const askFriend = useAskFriend()
  const requests = requestLinksOn()

  useEffect(() => {
    track('receive_viewed', { source, method: 'buy' })
  }, [source])

  return (
    <div className="rl-page flex w-full flex-col gap-6 [&>*]:shrink-0" data-testid="buy-soon">
      <header className="relative flex flex-col items-center gap-4 pt-6 text-center">
        <span aria-hidden className="rl-ambient" />
        <IconTile tone="orange" size="l" className="!size-16 !rounded-full [&_svg]:!size-8"><CreditCard /></IconTile>
        <div className="flex flex-col gap-2">
          <Title level="1" weight="1" Component="h1" className="text-ds-text">{t('receive.buy.soonTitle', 'Buying in Gasless is coming soon')}</Title>
          <Text Component="p" className="mx-auto max-w-80 text-ds-text-secondary">
            {t('receive.buy.soonText', 'You can\'t pay by card here yet. Until then, get USDT one of these ways.')}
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
    </div>
  )
}
