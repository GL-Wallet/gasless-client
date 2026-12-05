import type { ReactNode } from 'react'
import { Button, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { Copy, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { FilterChips } from '@/shared/ui/filter-chips'
import { IconTile } from '@/shared/ui/icon-tile'
import { InsetSection, NumberedCell } from '@/shared/ui/walt'
import { EXCHANGE_NETWORK } from './exchanges'

type ExchangeId = keyof typeof EXCHANGE_NETWORK

const EXCHANGE_NAMES: Record<Exclude<ExchangeId, 'other'>, string> = {
  binance: 'Binance',
  bybit: 'Bybit',
  okx: 'OKX',
}

/**
 * "From an exchange" (owner 2026-12-04): its own step guide instead of the
 * generic address page. Text-only exchange tabs show the network label that
 * exchange uses; then Withdraw → USDT, the network (highlighted), the address
 * with Copy, the minimum withdrawal, and a clear "wrong network = lost funds".
 */
export function ExchangeGuide({ address, onCopy, arrival }: {
  address: string
  onCopy: () => void
  /** The shared "It arrives in about 1 minute" row. */
  arrival: { icon: ReactNode, title: ReactNode, subtitle?: ReactNode }
}) {
  const { t } = useTranslation()
  const [exchange, setExchange] = useState<ExchangeId>('binance')
  const network = EXCHANGE_NETWORK[exchange]
  const name = exchange === 'other' ? t('receive.exchange.other', 'Other') : EXCHANGE_NAMES[exchange]
  const net = <b className="rl-net" data-testid="exchange-network" />

  return (
    <div className="flex flex-col gap-5" data-testid="exchange-guide">
      <FilterChips
        label={t('receive.exchange.pick', 'Your exchange')}
        value={exchange}
        onChange={setExchange}
        items={[
          { value: 'binance', label: 'Binance' },
          { value: 'bybit', label: 'Bybit' },
          { value: 'okx', label: 'OKX' },
          { value: 'other', label: t('receive.exchange.other', 'Other') },
        ]}
      />

      <InsetSection
        header={exchange === 'other'
          ? t('receive.exchange.stepsOther', 'In your exchange')
          : t('receive.exchange.steps', { defaultValue: 'In {{exchange}}', exchange: name })}
        data-testid="receive-steps"
      >
        {[
          <NumberedCell
            key="usdt"
            n={1}
            title={t('receive.exchange.chooseUsdt', 'Open Withdraw and choose USDT')}
            subtitle={t('receive.exchange.chooseUsdtSub', 'Find Withdraw in the wallet or assets section, then pick USDT (Tether).')}
          />,
          <NumberedCell
            key="network"
            n={2}
            title={t('receive.exchange.network', 'Choose the network')}
            subtitle={<Trans i18nKey="receive.exchange.networkSub" defaults="Pick <b>{{network}}</b>. Not ERC20, BEP20 or any other." values={{ network }} components={{ b: net }} />}
          />,
          <NumberedCell
            key="address"
            n={3}
            title={t('receive.exchange.paste', 'Paste your address')}
            subtitle={(
              <span className="mt-1 flex flex-col items-start gap-2">
                <Text Component="span" className="tabular select-all break-all font-mono text-ds-text" data-testid="exchange-address">{address}</Text>
                <Button mode="bezeled" size="s" className="min-h-11" before={<Copy className="size-4" aria-hidden />} onClick={onCopy}>
                  {t('receive.page.copy', 'Copy address')}
                </Button>
              </span>
            )}
          />,
          <NumberedCell
            key="minimum"
            n={4}
            title={t('receive.exchange.minimum', 'Check the minimum, then send')}
            subtitle={t('receive.exchange.minimumSub', 'The exchange shows its minimum withdrawal and its own fee. Send at least the minimum; the fee comes off the amount.')}
          />,
          <NumberedCell key="arrives" icon={arrival.icon} title={arrival.title} subtitle={arrival.subtitle} />,
        ]}
      </InsetSection>

      <div className="walt-card flex items-start gap-3 px-4 py-3" role="note" data-testid="exchange-warning">
        <IconTile tone="danger" className="mt-0.5"><TriangleAlert /></IconTile>
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text weight="2" Component="span" className="!text-ds-text">{t('receive.exchange.warnTitle', 'Wrong network = lost funds')}</Text>
          <Subheadline level="1" Component="span" className="!text-ds-text-secondary">
            {t('receive.exchange.warnText', { defaultValue: 'Only USDT sent on {{network}} arrives here. USDT sent on ERC20, BEP20 or another network cannot be recovered.', network })}
          </Subheadline>
        </div>
      </div>
    </div>
  )
}
