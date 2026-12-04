/**
 * Home, Telegram Wallet style (spec 005, skill gasless-ui,
 * docs/design/references/tg-wallet-home-*.png): total balance, round actions,
 * one inset card per asset, transaction history sheet.
 * Read-only: balance store, /exchange/info rate, TronGrid history.
 */
import type { ReactNode } from 'react'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { setBalanceHidden, useBalanceHidden } from '@/shared/lib/hide-balance'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { RoundAction } from '@/shared/ui/round-action'
import { Skeleton } from '@/shared/ui/skeleton'
import { Avatar, Cell, Text } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { coinTransitionName, formatToken, formatUsd, TOKENS, useExchangeAddress, useRecentActivity, useUsdPrices } from '../model'
import { ReceiveHub } from './hubs/ReceiveHub'
import { SendHub } from './hubs/SendHub'
import { BalanceHeadline, HistoryFooterButton, HistorySheet } from './shared'

function TotalBalance({ loading, refreshing }: { loading: boolean, refreshing: boolean }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const hidden = useBalanceHidden()
  const trxUsd = prices.TRX !== undefined ? wallet.balances.TRX * prices.TRX : undefined
  const total = wallet.balances.USDT + (trxUsd ?? 0)

  return (
    <div className="flex flex-col items-center pb-4 pt-6 text-center">
      {/* Tap the balance to hide it (Telegram Wallet). The whole block is the 44 px+ target. */}
      <button
        type="button"
        aria-pressed={hidden}
        aria-label={hidden
          ? t('wallet.balance.hiddenLabel', 'Balance hidden. Tap to show.')
          : t('wallet.balance.hideLabel', 'Total balance. Tap to hide.')}
        onClick={() => {
          hapticSelection()
          setBalanceHidden(!hidden)
        }}
        className="flex flex-col items-center rounded-2xl px-4 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      >
        <span className="flex h-5 items-center gap-1.5 text-subhead text-ds-text-secondary">
          {refreshing
            ? (
                <>
                  <LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden />
                  {t('wallet.balance.updating', 'Updating…')}
                </>
              )
            : (
                <>
                  {t('wallet.balance.total', 'Total balance')}
                  {hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </>
              )}
        </span>
        <HiddenAmount className="rounded-xl">
          <BalanceHeadline value={total} loading={loading} />
        </HiddenAmount>
      </button>
      {wallet.balances.TRX > 0 && trxUsd === undefined && !prices.isLoading && (
        <p className="text-footnote text-ds-text-secondary">
          {t('wallet.balance.trxUnpriced', 'TRX value not included')}
        </p>
      )}
    </div>
  )
}

/** Send and Receive open method hubs (Walt); Exchange is one flow. */
function HomeActions() {
  const { t } = useTranslation()
  const [hub, setHub] = useState<'send' | 'receive' | null>(null)

  return (
    <div className="flex justify-center gap-4 pb-6">
      <RoundAction icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={() => setHub('send')} />
      <RoundAction icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={() => setHub('receive')} />
      <RoundAction icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
      <SendHub open={hub === 'send'} onOpenChange={o => setHub(o ? 'send' : null)} />
      <ReceiveHub open={hub === 'receive'} onOpenChange={o => setHub(o ? 'receive' : null)} />
    </div>
  )
}

function AssetCards({ loading }: { loading: boolean }) {
  const wallet = useWallet()
  const prices = useUsdPrices()
  const { i18n } = useTranslation()

  return (
    <ul className="flex flex-col gap-2.5 pb-6">
      {(Object.keys(TOKENS) as AVAILABLE_TOKENS[]).map((token) => {
        const balance = wallet.balances[token]
        const price = prices[token]
        const amount = formatToken(balance, token, i18n.language)
        const usd = price !== undefined ? formatUsd(balance * price, i18n.language) : undefined
        return (
          <m.li key={token} whileTap={{ scale: 0.98 }} transition={SPRING.press} className="overflow-hidden rounded-2xl bg-tg-section">
            <Cell
              Component="button"
              type="button"
              className="w-full text-left"
              aria-label={loading ? TOKENS[token].name : [TOKENS[token].name, amount, usd].filter(Boolean).join(', ')}
              before={<Avatar size={48} src={TOKENS[token].icon} alt="" style={coinTransitionName(token)} />}
              subtitle={loading ? <Skeleton className="mt-1 h-4 w-20" /> : <span className="tabular text-ds-text-secondary"><HiddenAmount>{amount}</HiddenAmount></span>}
              after={loading
                ? <Skeleton className="h-5 w-14" />
                : <Text className="tabular"><HiddenAmount>{usd ?? ''}</HiddenAmount></Text>}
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
    </ul>
  )
}

function RecentHistory({ emptyAction }: { emptyAction?: ReactNode }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const history = useRecentActivity(wallet.address, 5)
  const exchangeAddress = useExchangeAddress()

  return (
    <HistorySheet
      walletAddress={wallet.address}
      token={AVAILABLE_TOKENS.USDT}
      title={t('wallet.history.recent', 'Recent activity')}
      items={history.items}
      isLoading={history.isLoading}
      isError={history.isError}
      onRetry={history.refetch}
      exchangeAddress={exchangeAddress}
      emptyText={t('activity.emptyText', 'Your sends and deposits will show up here.')}
      emptyAction={emptyAction}
      footer={history.items?.length
        ? (
            <HistoryFooterButton onClick={() => navigate(ROUTES.ACTIVITY)}>
              {t('wallet.history.seeAll', 'See all')}
            </HistoryFooterButton>
          )
        : null}
    />
  )
}

/**
 * Wallet tab. Job: "how much do I have, and what can I do with it?"
 * Balance (tap to hide; cached value with "Updating…" on later launches),
 * four actions, notices that need the user (TRX for fees, setup), asset
 * cards, recent activity with its empty state inside the card.
 */
export function WalletHome({ loading, refreshing = false, header, notices, emptyAction, className }: {
  loading: boolean
  refreshing?: boolean
  header?: ReactNode
  notices?: ReactNode
  /** Empty-history action (Receive USDT for a new wallet). */
  emptyAction?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-h-full w-full flex-col', className)}>
      {header}
      <TotalBalance loading={loading} refreshing={refreshing} />
      <HomeActions />
      {notices}
      <AssetCards loading={loading} />
      <RecentHistory emptyAction={emptyAction} />
    </div>
  )
}
