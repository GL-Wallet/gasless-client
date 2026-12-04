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
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useQuickSendRecipients } from '../lib/quick-send'
import { useExchangeAddress, useRecentActivity, useUsdPrices } from '../model'
import { ActionTiles, AssetGrid, HomeHero, QuickSend, ScheduledPayments, WalletTypeChip } from './HomeSections'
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
        aria-describedby="balance-hide-hint"
        onClick={() => {
          hapticSelection()
          setBalanceHidden(!hidden)
        }}
        className="flex flex-col items-center rounded-2xl px-4 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      >
        <span id="balance-hide-hint" className="sr-only">
          {hidden ? t('wallet.balance.hiddenLabel', 'Balance hidden. Tap to show.') : t('wallet.balance.hideLabel', 'Total balance. Tap to hide.')}
        </span>
        <span aria-live="polite" className="flex h-5 items-center gap-1.5 text-subhead text-ds-text-secondary">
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

function RecentHistory({ emptyAction }: { emptyAction?: ReactNode }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  // Same query as Quick send (30 rows): one TronGrid call per token on Home.
  const recent = useRecentActivity(wallet.address, 30)
  const history = { ...recent, items: recent.items?.slice(0, 5) }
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
 * Hero balance (tap to hide; cached value with "Updating…" on later launches),
 * wallet-type chip, action tiles (Receive, Send, Exchange, Scan), notices that
 * need the user (TRX for fees, setup), Quick send, asset grid, recent activity
 * with its empty state inside the card.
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
  const wallet = useWallet()
  const quickSend = useQuickSendRecipients(wallet.address)
  const [hub, setHub] = useState<'send' | 'receive' | null>(null)
  return (
    <div className={cn('flex min-h-full w-full flex-col', className)}>
      {header}
      <HomeHero>
        <TotalBalance loading={loading} refreshing={refreshing} />
      </HomeHero>
      <WalletTypeChip />
      <ActionTiles onHub={setHub} />
      {notices}
      <AssetGrid loading={loading} />
      <QuickSend {...quickSend} onNew={() => setHub('send')} />
      <ScheduledPayments />
      <RecentHistory emptyAction={emptyAction} />
      <SendHub open={hub === 'send'} onOpenChange={o => setHub(o ? 'send' : null)} recipients={quickSend.recipients} />
      <ReceiveHub open={hub === 'receive'} onOpenChange={o => setHub(o ? 'receive' : null)} />
    </div>
  )
}
