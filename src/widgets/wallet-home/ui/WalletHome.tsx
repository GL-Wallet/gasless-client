/**
 * Wallet tab, the owner's Walt target (docs/design/references/walt/home-target-owner.png,
 * spec 010): centred "Total Balance" with a "+" (Receive), three round actions,
 * one card per row (feature card, then assets), "Transaction history" sheet.
 * Read-only: balance store, /exchange/info rate, TronGrid history.
 */
import type { ReactNode } from 'react'
import { useWallet } from '@/entities/wallet'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { setBalanceHidden, useBalanceHidden } from '@/shared/lib/hide-balance'
import { listStagger, navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { CARD_SECTION } from '@/shared/ui/card-section'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { RoundAction, RoundActions } from '@/shared/ui/round-action'
import { Skeleton } from '@/shared/ui/skeleton'
import { Avatar, Caption, Cell, Headline, IconButton, List, Section, Subheadline, Tappable, Text } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp, Eye, EyeOff, Gift, Link2, LoaderCircle, Plus } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { formatToken, formatUnitPrice, formatUsd, HOME_NAME, TOKENS, useExchangeAddress, useRecentActivity, useUsdPrices } from '../model'
import { CoinIcon } from './CoinIcon'
import { ReceiveHub } from './hubs/ReceiveHub'
import { SendHub } from './hubs/SendHub'
import { BalanceHeadline, HistoryFooterButton, HistorySheet } from './shared'

function TotalBalance({ loading, refreshing, onReceive, label }: { loading: boolean, refreshing: boolean, onReceive: () => void, label?: ReactNode }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const hidden = useBalanceHidden()
  const trxUsd = prices.TRX !== undefined ? wallet.balances.TRX * prices.TRX : undefined
  const total = wallet.balances.USDT + (trxUsd ?? 0)

  return (
    <div className="relative flex flex-col items-center pb-6 pt-6 text-center">
      {/* Walt ref-36 + GLASS A: a 36 pt thin-glass eye toggle in the header, right side. */}
      <IconButton
        mode="plain"
        size="m"
        aria-label={hidden ? t('wallet.balance.show', 'Show balance') : t('wallet.balance.hide', 'Hide balance')}
        aria-pressed={hidden}
        onClick={() => {
          hapticSelection()
          setBalanceHidden(!hidden)
        }}
        className="!absolute right-0 top-1 !flex !size-11 !items-center !justify-center !rounded-full !p-0"
      >
        <span aria-hidden className="glass--thin flex size-9 items-center justify-center rounded-full text-ds-text">
          {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </span>
      </IconButton>
      {refreshing
        ? (
            // Walt ref-03: a 13 pt "Updating" with a 12 pt spinner, in the title's slot.
            <Caption level="1" aria-live="polite" className="flex h-4 items-center gap-1 text-ds-text-secondary">
              <LoaderCircle className="size-3 motion-safe:animate-spin" aria-hidden />
              {t('wallet.balance.updating', 'Updating')}
            </Caption>
          )
        // Slot (owner decision): "Total Balance" with one wallet; the wallet picker label with two or more.
        : <div aria-live="polite" className="flex h-4 items-center">{label ?? <Caption level="1" className="text-ds-text-secondary">{t('wallet.balance.totalTitle', 'Total Balance')}</Caption>}</div>}
      <div className="mt-1 flex items-center gap-2">
        {/* Tap the number to hide it (Walt). */}
        <Tappable
          Component="button"
          type="button"
          aria-pressed={hidden}
          aria-describedby="balance-hide-hint"
          onClick={() => {
            hapticSelection()
            setBalanceHidden(!hidden)
          }}
          className="rounded-card outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
        >
          <span id="balance-hide-hint" className="sr-only">
            {hidden ? t('wallet.balance.hiddenLabel', 'Balance hidden. Tap to show.') : t('wallet.balance.hideLabel', 'Total balance. Tap to hide.')}
          </span>
          <HiddenAmount className="rounded-input">
            <BalanceHeadline value={total} loading={loading} dim={refreshing} />
          </HiddenAmount>
        </Tappable>
        {/* "+" next to the number: add money (Receive hub). 44 px target around a 28 px circle. */}
        <IconButton
          mode="plain"
          size="m"
          aria-label={t('wallet.balance.add', 'Add money')}
          onClick={() => {
            hapticImpact('light')
            onReceive()
          }}
          className={cn('-m-2 !flex !size-11 !items-center !justify-center !self-center !rounded-full !p-0', hidden && 'opacity-40')}
        >
          <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-ds-accent text-ds-on-accent">
            <Plus className="size-5 stroke-[2.6]" />
          </span>
        </IconButton>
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
 * One Walt row card: a TGUI Section holding one Cell (40 px Avatar before,
 * title, subtitle, value after). Each card is its own rounded block, 8 px apart.
 */
function RowCard({ icon, title, subtitle, after, onClick, label, dim }: {
  icon: ReactNode
  title: ReactNode
  subtitle: ReactNode
  after?: ReactNode
  onClick: () => void
  label?: string
  /** Hint colour while the balances refresh (Walt ref-03). */
  dim?: boolean
}) {
  return (
    <Section className={CARD_SECTION}>
      <Cell
        Component="button"
        type="button"
        aria-label={label}
        className="walt-row-52 w-full text-left"
        before={icon}
        subtitle={subtitle}
        after={after === undefined ? undefined : <Text className={cn('tabular text-ds-text', dim && 'walt-amount--dim')}>{after}</Text>}
        onClick={() => {
          hapticImpact('light')
          onClick()
        }}
      >
        {title}
      </Cell>
    </Section>
  )
}

/**
 * One feature card above the assets (Walt's "TON Space · Start exploring TON").
 * Connect your wallet once that ships (flag ownWallet), else the invite promo.
 */
function FeatureCard() {
  const { t } = useTranslation()
  const connect = isFlagOn('ownWallet')
  // An empty wallet already gets "Receive your first USDT" from the setup card above
  // (Walt ref-04: setup card, then the promo), so this card never repeats it.
  return (
    <RowCard
      icon={(
        // Lighter than the asset coins (Walt's promo slot recedes): a tinted badge.
        <Avatar size={40} className="!bg-ds-accent/15 !text-ds-link">
          {connect ? <Link2 className="size-5" aria-hidden /> : <Gift className="size-5" aria-hidden />}
        </Avatar>
      )}
      title={connect ? t('home.feature.connect.title', 'Connect your wallet') : t('home.feature.invite.title', 'Invite friends')}
      subtitle={(
        <span className="text-ds-link-strong">
          {connect ? t('home.feature.connect.subtitle', 'TronLink, OKX and more') : t('home.feature.invite.subtitle', 'Get 10% of their fees')}
        </span>
      )}
      onClick={() => connect ? navigateForward(ROUTES.CONNECT_WALLET) : navigate(ROUTES.REFERRAL)}
    />
  )
}

/**
 * Cards: one feature card first (the invite promo today; ui/own-wallet swaps in
 * "Connect your wallet" when that ships), then one card per asset.
 */
/** Asset rows stagger in once per app session (first paint, M5). */
let assetsStaggered = false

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
      <m.div key={token} variants={listStagger.item}>
        <RowCard
          label={loading || hidden ? name : [name, amount, usd].filter(Boolean).join(', ')}
          icon={<CoinIcon token={token} size={40} />}
          // Walt cold start (ref-03): a 12 pt bar over a 10 pt bar.
          title={loading ? <Skeleton className="h-3 w-24 rounded-full" /> : name}
          // Walt: "250.5 USDT · $1.00" (amount, then the unit price). Hidden (ref-36):
          // the unit stays readable, "USDT · $1.00"; only our holdings go.
          subtitle={loading
            ? <Skeleton className="mt-1.5 h-2.5 w-16 rounded-full" />
            : (
                <span className={cn('tabular', refreshing && 'walt-amount--dim')}>
                  {hidden ? token : amount}
                  {unitPrice}
                </span>
              )}
          dim={refreshing}
          after={loading ? <Skeleton className="h-3 w-12 rounded-full" /> : <HiddenAmount>{usd ?? ''}</HiddenAmount>}
          onClick={() => navigateForward(`${ROUTES.TRANSACTIONS}/${token}`)}
        />
      </m.div>
    )
  }

  return (
    <m.div
      className="pb-6"
      initial={assetsStaggered || loading ? false : 'hidden'}
      animate="show"
      variants={listStagger.container}
      onAnimationComplete={() => {
        assetsStaggered = true
      }}
    >
      {/* Walt: one 12 pt gap between every card. */}
      <List className="!p-0 [&>*:not(:last-child)]:!mb-3">
        <FeatureCard />
        {row(AVAILABLE_TOKENS.USDT)}
        {/* Empty wallet (Walt ref-04): Dollars, then a "Crypto" group with its total. */}
        {empty && <CryptoHeader />}
        {(Object.keys(TOKENS) as AVAILABLE_TOKENS[]).filter(token => token !== AVAILABLE_TOKENS.USDT).map(row)}
      </List>
    </m.div>
  )
}

/** Walt ref-04 "Crypto · Total: $0.00": 17 semibold title, 15 hint total on the right. */
function CryptoHeader() {
  const { t, i18n } = useTranslation()
  return (
    <div className="flex items-baseline justify-between px-4 pt-3">
      <Headline weight="2" Component="h2" className="text-ds-text">{t('home.crypto.title', 'Crypto')}</Headline>
      <Subheadline className="tabular text-ds-text-secondary">
        {t('home.crypto.total', { defaultValue: 'Total: {{value}}', value: new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'USD' }).format(0) })}
      </Subheadline>
    </div>
  )
}

function RecentHistory({ emptyAction }: { emptyAction?: ReactNode }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  // Same query as the Send hub's recent recipients (30 rows): one TronGrid call per token.
  const recent = useRecentActivity(wallet.address, 30)
  const items = recent.items?.slice(0, 5)
  const exchangeAddress = useExchangeAddress()

  // No history yet: the "Receive your first USDT" card is the call to action; an empty
  // sheet under the tab bar adds nothing.
  if (!recent.isLoading && !recent.isError && items?.length === 0)
    return null

  return (
    <HistorySheet
      walletAddress={wallet.address}
      token={AVAILABLE_TOKENS.USDT}
      title={t('wallet.history.title', 'Transaction history')}
      items={items}
      isLoading={recent.isLoading}
      isError={recent.isError}
      onRetry={recent.refetch}
      exchangeAddress={exchangeAddress}
      emptyText={t('activity.emptyText', 'Your sends and deposits will show up here.')}
      emptyAction={emptyAction}
      footer={items?.length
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
 * Balance (tap to hide; "+" adds money; cached value with "Updating…" on later
 * launches), Send · Exchange · Receive, notices only when they need the user
 * (TRX for fees, setup), feature card and asset cards, transaction history.
 */
export function WalletHome({ loading, refreshing = false, header, balanceLabel, setup, notices, emptyAction, className }: {
  loading: boolean
  refreshing?: boolean
  header?: ReactNode
  /** Replaces "Total Balance" above the balance (wallet picker label with 2+ wallets). */
  balanceLabel?: ReactNode
  /** Setup progress card: leads, between the balance and the actions (Walt ref-04). */
  setup?: ReactNode
  notices?: ReactNode
  /** Empty-history action (Receive USDT for a new wallet). */
  emptyAction?: ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  const [hub, setHub] = useState<'send' | 'receive' | null>(null)

  return (
    <div className={cn('flex min-h-full w-full flex-col', className)}>
      {header}
      <TotalBalance loading={loading} refreshing={refreshing} onReceive={() => setHub('receive')} label={balanceLabel} />
      {setup}
      <div className="pb-6">
        <RoundActions>
          <RoundAction size="l" icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={() => setHub('send')} />
          <RoundAction size="l" icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
          <RoundAction size="l" icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={() => setHub('receive')} />
        </RoundActions>
      </div>
      {notices}
      <AssetList loading={loading} refreshing={refreshing} />
      <RecentHistory emptyAction={emptyAction} />
      <SendHub open={hub === 'send'} onOpenChange={o => setHub(o ? 'send' : null)} />
      <ReceiveHub open={hub === 'receive'} onOpenChange={o => setHub(o ? 'receive' : null)} />
    </div>
  )
}
