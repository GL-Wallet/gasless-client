/**
 * Home, Telegram Wallet style (spec 005, skill gasless-ui,
 * docs/design/references/tg-wallet-home-*.png): total balance, round actions,
 * one inset card per asset, transaction history sheet.
 * Read-only: balance store, /exchange/info rate, TronGrid history.
 */
import type { ReactNode } from 'react'
import { useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { listStagger, navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { RoundAction } from '@/shared/ui/round-action'
import { Skeleton } from '@/shared/ui/skeleton'
import { Avatar, Cell, Text } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp } from 'lucide-react'
import { m } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { coinTransitionName, formatToken, formatUsd, TOKENS, useRecentHistory, useUsdPrices } from '../model'
import { BalanceHeadline, HistoryFooterButton, HistorySheet } from './shared'

function TotalBalance({ loading }: { loading: boolean }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const trxUsd = prices.TRX !== undefined ? wallet.balances.TRX * prices.TRX : undefined
  const total = wallet.balances.USDT + (trxUsd ?? 0)

  return (
    <div className="flex flex-col items-center pb-4 pt-8 text-center">
      <p className="text-subhead text-ds-text-secondary">{t('wallet.balance.total', 'Total balance')}</p>
      <BalanceHeadline value={total} loading={loading} />
      {wallet.balances.TRX > 0 && trxUsd === undefined && !prices.isLoading && (
        <p className="text-footnote text-ds-text-secondary">
          {t('wallet.balance.trxUnpriced', 'TRX value not included')}
        </p>
      )}
    </div>
  )
}

function HomeActions() {
  const { t } = useTranslation()

  return (
    <div className="flex justify-center gap-4 pb-6">
      <RoundAction icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={() => navigateForward(ROUTES.WALLET_TRANSFER)} />
      <RoundAction icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={() => navigateForward(receivePath('home'))} />
      <RoundAction icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
    </div>
  )
}

function AssetCards({ loading }: { loading: boolean }) {
  const wallet = useWallet()
  const prices = useUsdPrices()
  const { i18n } = useTranslation()

  return (
    <m.ul className="flex flex-col gap-2.5 pb-6" initial="hidden" animate="show" variants={listStagger.container}>
      {(Object.keys(TOKENS) as AVAILABLE_TOKENS[]).map((token) => {
        const balance = wallet.balances[token]
        const price = prices[token]
        const amount = formatToken(balance, token, i18n.language)
        const usd = price !== undefined ? formatUsd(balance * price, i18n.language) : undefined
        return (
          <m.li key={token} variants={listStagger.item} whileTap={{ scale: 0.98 }} className="overflow-hidden rounded-2xl bg-tg-section">
            <Cell
              Component="button"
              type="button"
              className="w-full text-left"
              aria-label={loading ? TOKENS[token].name : [TOKENS[token].name, amount, usd].filter(Boolean).join(', ')}
              before={<Avatar size={48} src={TOKENS[token].icon} alt="" style={coinTransitionName(token)} />}
              subtitle={loading ? <Skeleton className="mt-1 h-4 w-20" /> : <span className="tabular text-ds-text-secondary">{amount}</span>}
              after={loading
                ? <Skeleton className="h-5 w-14" />
                : <Text className="tabular">{usd ?? ''}</Text>}
              onClick={() => {
                hapticImpact('light')
                navigateForward(`${ROUTES.TRANSACTIONS}/${token}`)
              }}
            >
              {TOKENS[token].name}
            </Cell>
          </m.li>
        )
      })}
    </m.ul>
  )
}

function RecentHistory() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const history = useRecentHistory(wallet.address, AVAILABLE_TOKENS.USDT, 5)

  return (
    <HistorySheet
      walletAddress={wallet.address}
      token={AVAILABLE_TOKENS.USDT}
      items={history.data}
      isLoading={history.isLoading}
      isError={history.isError}
      onRetry={() => history.refetch()}
      // No action here: the empty-wallet card above already leads to Receive (one primary action).
      footer={history.data?.length
        ? (
            <HistoryFooterButton onClick={() => navigateForward(`${ROUTES.TRANSACTIONS}/${AVAILABLE_TOKENS.USDT}`)}>
              {t('wallet.history.seeAll', 'See all')}
            </HistoryFooterButton>
          )
        : null}
    />
  )
}

export function WalletHome({ loading, header, footer, className }: { loading: boolean, header?: ReactNode, footer?: ReactNode, className?: string }) {
  return (
    <div className={cn('flex min-h-full w-full flex-col', className)}>
      {header}
      <TotalBalance loading={loading} />
      <HomeActions />
      <AssetCards loading={loading} />
      {footer}
      <RecentHistory />
    </div>
  )
}
