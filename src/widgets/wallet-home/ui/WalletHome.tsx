/**
 * Wallet tab, the reference screen for "glass and life" (docs/design/system/GLASS-AND-LIFE.md
 * C + F, Walt ref-04/05/29/36/44); the top (balance, actions, plain page) follows the
 * owner reference docs/design/references/walt/tg-wallet-home-{dark,light}.png. Read-only: balance store, prices, TronGrid history.
 */
import type { ReactNode } from 'react'
import { Caption, Cell, Section, Subheadline, Tappable } from '@telegram-apps/telegram-ui'
import { LoaderCircle } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { setBalanceHidden, useBalanceHidden } from '@/shared/lib/hide-balance'
import { listStagger, navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Skeleton } from '@/shared/ui/skeleton'
import { formatToken, formatUnitPrice, formatUsd, HOME_NAME, TOKENS, usePrefetchAssetHistory, useRecentActivity, useUsdPrices } from '../model'
import { CoinIcon } from './CoinIcon'
import { HomeActions } from './HomeActions'
import { HomeBlocks } from './HomeBlocks'
import { HomeRecent } from './HomeRecent'
import { ReceiveHub } from './hubs/ReceiveHub'
import { SendHub } from './hubs/SendHub'
import { PromoCarousel } from './PromoCarousel'
import { BalanceHeadline } from './shared'
import './home-life.css'

function TotalBalance({ loading, refreshing, label }: { loading: boolean, refreshing: boolean, label?: ReactNode }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const hidden = useBalanceHidden()
  const trxUsd = prices.TRX !== undefined ? wallet.balances.TRX * prices.TRX : undefined
  const total = wallet.balances.USDT + (trxUsd ?? 0)
  const toggle = () => {
    hapticSelection()
    setBalanceHidden(!hidden)
  }

  return (
    <div className="hl-top relative flex flex-col items-center text-center">
      {refreshing
        ? (
            // U1: "Updating" in the title slot over the cached balance; the digits shimmer.
            <span aria-live="polite" className="hl-balance-label flex items-center gap-1">
              <LoaderCircle className="size-3.5 motion-safe:animate-spin" aria-hidden />
              {t('wallet.balance.updating', 'Updating')}
            </span>
          )
        // U7: the wallet picker label, always (owner 2026-12-04); "Total Balance" only without one.
        : <div aria-live="polite" className="hl-balance-label flex items-center">{label ?? t('wallet.balance.totalTitle', 'Total Balance')}</div>}
      <div className="hl-balance-row flex items-center">
        <Tappable
          Component="button"
          type="button"
          aria-pressed={hidden}
          aria-describedby="balance-hide-hint"
          onClick={toggle}
          className="rounded-card outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
        >
          <span id="balance-hide-hint" className="sr-only">
            {hidden ? t('wallet.balance.hiddenLabel', 'Balance hidden. Tap to show.') : t('wallet.balance.hideLabel', 'Total balance. Tap to hide.')}
          </span>
          <HiddenAmount className="rounded-input">
            <span className={cn('block', refreshing && !loading && 'hl-shimmer')}>
              <BalanceHeadline value={total} loading={loading} dim={refreshing} className="hl-hero" />
            </span>
          </HiddenAmount>
        </Tappable>
      </div>
      {wallet.balances.TRX > 0 && trxUsd === undefined && !prices.isLoading && (
        <Caption className="!text-ds-text-secondary">
          {t('wallet.balance.trxUnpriced', 'TRX value not included')}
        </Caption>
      )}
    </div>
  )
}

/**
 * The last balance read failed (wallet-ui, "The balance read fails"): one line under the
 * last known figure, and tapping it retries the read. The figure itself stays as it was,
 * so a transport failure never reads as an empty wallet.
 */
function BalanceUnavailable({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation()
  return (
    <Tappable
      Component="button"
      type="button"
      onClick={onRetry}
      // A 44 pt tap target around one line of caption (wallet-ui, "Interactive targets meet the platform minimum").
      className="-my-2 flex min-h-11 items-center justify-center rounded-card px-2 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
    >
      <Caption className="!text-ds-text-secondary">{t('wallet.balance.unavailable', 'Balance unavailable. Tap to retry.')}</Caption>
    </Tappable>
  )
}

const MotionCell = m.create(Cell)

/**
 * Asset cards (Walt ref-04/05): one r20 group, 40 pt coin, 16 regular name over a
 * 14 hint "1,250.75 USDT · $1.00", the dollar value on the right. Empty wallet
 * (ref-04): Dollars alone, then "Crypto · Total" over the rest. The coin is the
 * M1 morph source (CoinIcon: view-transition-name, layoutId fallback).
 */
function AssetList({ loading, refreshing }: { loading: boolean, refreshing: boolean }) {
  const wallet = useWallet()
  const prices = useUsdPrices()
  const hidden = useBalanceHidden()
  const { t, i18n } = useTranslation()
  const empty = !loading && wallet.balances.USDT === 0 && wallet.balances.TRX === 0

  const row = (token: AVAILABLE_TOKENS) => {
    const balance = wallet.balances[token]
    const price = prices[token]
    const amount = formatToken(balance, token, i18n.language)
    const usd = price !== undefined ? formatUsd(balance * price, i18n.language) : undefined
    const name = t(`home.asset.${token}`, HOME_NAME[token])
    const unitPrice = price !== undefined ? ` · ${formatUnitPrice(price, i18n.language)}` : ''
    return (
      <MotionCell
        key={token}
        variants={listStagger.item}
        Component="button"
        type="button"
        aria-label={loading || hidden ? name : [name, amount, usd].filter(Boolean).join(', ')}
        className="walt-row-52 w-full text-left"
        before={<CoinIcon token={token} size={40} />}
        subtitle={loading
          ? <Skeleton className="mt-1.5 h-2.5 w-16 rounded-full" />
          : (
              // Hidden (ref-36): the unit stays readable, "USDT · $1.00"; only our holdings go.
              <span className={cn('hl-row-sub tabular', refreshing && 'walt-amount--dim')}>
                {hidden ? token : amount}
                {unitPrice}
              </span>
            )}
        after={loading
          ? <Skeleton className="h-3 w-12 rounded-full" />
          : <span className={cn('hl-asset-value text-ds-text', refreshing && 'walt-amount--dim')}><HiddenAmount>{usd ?? ''}</HiddenAmount></span>}
        onClick={() => {
          hapticImpact('light')
          navigateForward(`${ROUTES.TRANSACTIONS}/${token}`)
        }}
      >
        {loading ? <Skeleton className="h-3 w-24 rounded-full" /> : <span className="hl-asset-title">{name}</span>}
      </MotionCell>
    )
  }
  const others = (Object.keys(TOKENS) as AVAILABLE_TOKENS[]).filter(token => token !== AVAILABLE_TOKENS.USDT)
  const group = (tokens: AVAILABLE_TOKENS[]) => (
    <div className="hl-card">
      <Section className="[&>div]:!bg-transparent [&>div]:!shadow-none [&_hr]:!ml-[68px]">{tokens.map(row)}</Section>
    </div>
  )

  return (
    <m.div
      className="flex flex-col gap-3"
      // In place, never staggered in (owner 2026-12-04: "reads as a jump"; KEEP-LIST M5).
      initial={false}
      animate="show"
      variants={listStagger.container}
    >
      {empty
        ? (
            <>
              {group([AVAILABLE_TOKENS.USDT])}
              <CryptoHeader />
              {group(others)}
            </>
          )
        : group([AVAILABLE_TOKENS.USDT, ...others])}
    </m.div>
  )
}

/** Walt ref-04 "Crypto · Total: $0.00": a 15 hint header outside the card. */
function CryptoHeader() {
  const { t, i18n } = useTranslation()
  return (
    <div className="-mb-1 flex items-baseline justify-between px-4 pt-1">
      <Subheadline Component="h2" className="text-ds-text-secondary">{t('home.crypto.title', 'Crypto')}</Subheadline>
      <Subheadline className="tabular text-ds-text-secondary">
        {t('home.crypto.total', { defaultValue: 'Total: {{value}}', value: new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'USD' }).format(0) })}
      </Subheadline>
    </div>
  )
}

/**
 * Wallet tab (GLASS-AND-LIFE C + F, Walt ref-04/44). Job: "how much do I have,
 * and what can I do with it?" Order: balance on an ambient glow (eye toggle,
 * wallet picker label, "Updating" shimmer), the setup pill, four action tiles,
 * notices, the promo carousel, the asset group, a 3-row "Recent activity", and AT
 * MOST ONE contextual card (claimable rewards, else low fee fuel; HomeBlocks).
 */
export function WalletHome({ loading, refreshing = false, unavailable = false, onRetry, header, balanceLabel, setup, notices, backupPending = false, className }: {
  loading: boolean
  refreshing?: boolean
  /** The last balance read failed: the figure on screen is the last known one (wallet-ui, "The balance read fails"). */
  unavailable?: boolean
  /** Retries that read; the "unavailable" line under the balance taps into it. */
  onRetry?: () => void
  header?: ReactNode
  /** Replaces "Total Balance" above the balance (the wallet picker label, KEEP U7). */
  balanceLabel?: ReactNode
  /** Setup progress pill, under the balance (Walt ref-04). */
  setup?: ReactNode
  notices?: ReactNode
  /** The recovery phrase is not backed up yet: the promo carousel shows its slide. */
  backupPending?: boolean
  className?: string
}) {
  const [hub, setHub] = useState<'send' | 'receive' | null>(null)
  const wallet = useWallet()
  const hasHistory = !!useRecentActivity(wallet.address, 30).items?.length
  usePrefetchAssetHistory(wallet.address)

  return (
    <div className={cn('hl-home flex min-h-full w-full flex-col gap-3', className)}>
      {header}
      <TotalBalance loading={loading} refreshing={refreshing} label={balanceLabel} />
      {unavailable && <BalanceUnavailable onRetry={onRetry} />}
      {setup}
      <HomeActions onSend={() => setHub('send')} onReceive={() => setHub('receive')} />
      {notices}
      <PromoCarousel backupPending={backupPending} />
      <AssetList loading={loading} refreshing={refreshing} />
      {/* The blocks follow the history teaser, or lead it while there is no history yet. */}
      {!hasHistory && <HomeBlocks />}
      <div className="pt-3">
        <HomeRecent />
      </div>
      {hasHistory && <HomeBlocks />}
      <SendHub open={hub === 'send'} onOpenChange={o => setHub(o ? 'send' : null)} />
      <ReceiveHub open={hub === 'receive'} onOpenChange={o => setHub(o ? 'receive' : null)} />
    </div>
  )
}
