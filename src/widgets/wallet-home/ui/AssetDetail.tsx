import { useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
/**
 * Asset detail, Walt ref-32 (WALT-SYSTEM pattern 5): a left-aligned head (56 pt coin
 * that morphs from the Home row, name plus a network chip, the unit price 34 bold),
 * the network line, a "Your balance" card (value 28 bold, token amount), the token
 * history under date headers, and a sticky bottom bar of two 48 pt pills (Receive,
 * Send) plus a round Exchange button over a 24 pt page-colour fade.
 * No price chart: USDT is pegged and we have no TRX price history.
 */
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { ActionPill, ActionRound } from '@/shared/ui/walt'
import { Avatar, Caption, Cell, Link, Section, Spinner, Title } from '@telegram-apps/telegram-ui'
import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formatUnitPrice, HOME_NAME, TOKENS, useExchangeAddress, useHistoryPages, useUsdPrices } from '../model'
import { CoinIcon } from './CoinIcon'
import { BalanceHeadline, FlowAmount, HistoryFooterButton, HistorySheet } from './shared'

function AssetHistory({ token }: { token: AVAILABLE_TOKENS }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const history = useHistoryPages(wallet.address, token)
  const exchangeAddress = useExchangeAddress()

  return (
    <HistorySheet
      walletAddress={wallet.address}
      token={token}
      items={history.data}
      isLoading={history.isLoading}
      isError={history.isError}
      onRetry={() => history.refetch()}
      exchangeAddress={exchangeAddress}
      title={null}
      groupByDay
      footer={history.hasNextPage
        ? (
            <HistoryFooterButton onClick={() => history.fetchNextPage()} loading={history.isFetchingNextPage}>
              {history.isFetchingNextPage
                ? <Spinner size="s" />
                : t('wallet.history.showMore', 'Show more')}
            </HistoryFooterButton>
          )
        : null}
    />
  )
}

/** `token` must be a known token: the page redirects other values before rendering this. */
export function AssetDetail({ token }: { token: AVAILABLE_TOKENS }) {
  const wallet = useWallet()
  const { t, i18n } = useTranslation()
  const prices = useUsdPrices()
  const balance = wallet.balances[token]
  const price = prices[token]
  const hasUsd = price !== undefined || prices.isLoading
  const name = t(`home.asset.${token}`, HOME_NAME[token])

  return (
    <div className="flex min-h-full w-full flex-col">
      <div className="flex flex-col items-start px-1 pb-3 pt-2">
        <CoinIcon token={token} size={56} />
        <div className="mt-3 flex items-center gap-2">
          <Title level="3" weight="2" Component="h1" className="text-ds-text">{name}</Title>
          <Caption level="1" weight="2" className="rounded-icon bg-ds-fill px-1.5 py-0.5 text-ds-text-secondary">
            {t('wallet.asset.chip', { defaultValue: '{{token}} · TRC-20', token })}
          </Caption>
        </div>
        {/* Walt's head figure is the asset's price; the holdings live in the card below. */}
        {price !== undefined && (
          <span className="walt-amount walt-amount--m tabular">{formatUnitPrice(price, i18n.language)}</span>
        )}
      </div>

      {/* Walt "This asset is on the TON Blockchain ›": 16 pt chain icon, 13 pt hint, 16 pt to the card. */}
      <Caption level="1" className="flex items-center justify-center gap-1 pb-4 text-center text-ds-text-secondary">
        <Avatar size={20} src={TOKENS[AVAILABLE_TOKENS.TRX].icon} alt="" className="!size-4" />
        {t('wallet.asset.onNetwork', 'This asset is on the')}
        <Link
          href={`https://tronscan.org/#/address/${wallet.address}`}
          onClick={(e) => {
            if (openExternalLink(`https://tronscan.org/#/address/${wallet.address}`))
              e.preventDefault()
          }}
          className="inline-flex items-center"
        >
          {t('wallet.asset.networkName', 'TRON network')}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      </Caption>

      {/* Walt "Your portfolio": the value 28 bold over the token amount, in one card. */}
      <Section header={<Section.Header>{t('wallet.asset.yourBalance', 'Your balance')}</Section.Header>} className="pb-4">
        <Cell
          multiline
          subtitle={(
            <HiddenAmount>
              <FlowAmount value={balance} suffix={token} className="text-ds-text-secondary" />
            </HiddenAmount>
          )}
        >
          {hasUsd
            ? <HiddenAmount className="rounded-input"><BalanceHeadline size="s" value={price !== undefined ? balance * price : undefined} loading={prices.isLoading} /></HiddenAmount>
            : <HiddenAmount><FlowAmount value={balance} suffix={token} className="walt-amount walt-amount--s" /></HiddenAmount>}
        </Cell>
      </Section>

      <AssetHistory token={token} />

      <div className="walt-bottom-bar -mx-4 mt-auto flex items-center gap-2">
        <ActionPill onClick={() => navigateForward(receivePath('asset'))}>
          {t('wallet.button.receive', 'Receive')}
        </ActionPill>
        <ActionPill onClick={() => navigateForward(`${ROUTES.WALLET_TRANSFER}/${token}`)}>
          {t('wallet.button.send', 'Send')}
        </ActionPill>
        {/* One Exchange action for every asset: TRX is an asset, not something we push. */}
        <ActionRound
          label={t('wallet.button.exchange', 'Exchange')}
          onClick={() => {
            hapticImpact('light')
            navigateForward(ROUTES.WALLET_EXCHANGE)
          }}
        >
          <ArrowLeftRight className="size-6" aria-hidden />
        </ActionRound>
      </div>
    </div>
  )
}
