/**
 * Asset detail, Telegram Wallet style (docs/design/references/tg-wallet-asset-light.png):
 * big coin icon (shared element from the Home row), "<Token> balance", USD
 * headline with the token amount below, round actions, and the full history of
 * the token with paging. Rows open the transaction details.
 */
import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { RoundAction, RoundActions } from '@/shared/ui/round-action'
import { Avatar, Caption, Spinner, Subheadline } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { coinTransitionName, TOKENS, useExchangeAddress, useHistoryPages, useUsdPrices } from '../model'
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

  return (
    <div className="flex min-h-full w-full flex-col">
      <div className="flex flex-col items-center pb-5 pt-6 text-center">
        <Avatar size={96} src={TOKENS[token].icon} alt="" style={coinTransitionName(token)} />
        <Subheadline level="1" Component="h1" className="mt-4 text-ds-text-secondary">
          {t('wallet.asset.balance', { defaultValue: '{{name}} balance', name: TOKENS[token].name })}
        </Subheadline>
        {hasUsd
          ? <HiddenAmount className="rounded-xl"><BalanceHeadline size="l" value={price !== undefined ? balance * price : undefined} loading={prices.isLoading} /></HiddenAmount>
          : null}
        <HiddenAmount>
          <FlowAmount
            value={balance}
            suffix={token}
            className={hasUsd ? 'text-[17px] text-ds-text-secondary' : 'text-[44px] font-bold leading-[52px] text-ds-text'}
          />
        </HiddenAmount>
        <Caption level="1" className="mt-1 rounded-full bg-ds-fill px-2.5 py-0.5 text-ds-text-secondary">
          {t('wallet.asset.network', { defaultValue: '{{token}} · TRON network', token })}
        </Caption>
      </div>

      <RoundActions className="!justify-center !gap-4 !pb-6">
        <RoundAction icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={() => navigateForward(`${ROUTES.WALLET_TRANSFER}/${token}`)} />
        <RoundAction icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={() => navigateForward(receivePath('asset'))} />
        {/* One Exchange action for every asset: TRX is an asset, not something we push. */}
        <RoundAction icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
      </RoundActions>

      <AssetHistory token={token} />
    </div>
  )
}
