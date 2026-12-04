/**
 * Asset detail, Walt ref-32 (WALT-SYSTEM pattern 5): a left-aligned head (56 pt coin
 * that morphs from the Home row, name plus a network chip, the value 34 bold, the
 * token amount), an info row with the network link, the token history, and a sticky
 * bottom bar of two pills (Receive, Send) plus a round Exchange button.
 * No price chart: USDT is pegged and we have no TRX price history.
 */
import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { ActionPill, ActionRound } from '@/shared/ui/walt'
import { Caption, Link, Spinner, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { HOME_NAME, useExchangeAddress, useHistoryPages, useUsdPrices } from '../model'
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
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const balance = wallet.balances[token]
  const price = prices[token]
  const hasUsd = price !== undefined || prices.isLoading
  const name = t(`home.asset.${token}`, HOME_NAME[token])

  return (
    <div className="flex min-h-full w-full flex-col">
      <div className="flex flex-col items-start px-1 pb-4 pt-2">
        <CoinIcon token={token} size={56} />
        <div className="mt-3 flex items-center gap-2">
          <Title level="3" weight="2" Component="h1" className="text-ds-text">{name}</Title>
          <Caption level="1" weight="2" className="rounded-md bg-ds-fill px-1.5 py-0.5 text-ds-text-secondary">
            {t('wallet.asset.chip', { defaultValue: '{{token}} · TRC-20', token })}
          </Caption>
        </div>
        {hasUsd
          ? <HiddenAmount className="rounded-xl"><BalanceHeadline size="m" value={price !== undefined ? balance * price : undefined} loading={prices.isLoading} /></HiddenAmount>
          : null}
        <HiddenAmount>
          <FlowAmount
            value={balance}
            suffix={token}
            className={hasUsd ? 'walt-amount-sub' : 'walt-amount walt-amount--m'}
          />
        </HiddenAmount>
      </div>

      {/* Walt's "This asset is on the TON Blockchain ›": the link part is interactive, so accent. */}
      <Subheadline level="2" className="flex items-center justify-center gap-1 pb-4 text-center text-ds-text-secondary">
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
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </Subheadline>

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
