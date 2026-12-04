/**
 * Shared pieces of the Wallet-style screens (spec 005, skill gasless-ui):
 * token metadata, USD prices, the animated balance, history rows.
 */
import type { TransactionItem } from '@/entities/transaction'
import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import type { ReactNode } from 'react'
import { fetchTransactionList, isSentByWallet } from '@/entities/transaction'
import { api } from '@/kernel/api'
import { listStagger } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { formatAmount } from '@/shared/ui/amount'
import { Skeleton } from '@/shared/ui/skeleton'
import { truncateString } from '@/shared/utils/truncateString'
import NumberFlow from '@number-flow/react'
import { useQuery } from '@tanstack/react-query'
import { Cell, Placeholder, Section, Text } from '@telegram-apps/telegram-ui'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'

export const TOKENS: Record<AVAILABLE_TOKENS, { name: string, icon: string }> = {
  USDT: { name: 'Tether USD', icon: '/icons/usdt.png' },
  TRX: { name: 'TRON', icon: '/icons/tron.png' },
}

/** Whole dollars without cents ("$250"), otherwise always two decimals ("$250.50"). */
function moneyDigits(value: number) {
  const cents = Math.round(value * 100)
  return cents % 100 === 0 ? 0 : 2
}

export const usd = {
  format: (value: number) => {
    const d = moneyDigits(value)
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d }).format(value)
  },
}

/** USD per token. USDT is pegged; TRX from /exchange/info (rate = TRX per USDT). */
export function useUsdPrices(): Record<AVAILABLE_TOKENS, number | undefined> & { isLoading: boolean } {
  const { data, isLoading } = useQuery({
    queryKey: ['exchange-info'],
    queryFn: api.exchangeInfo,
    staleTime: 60_000,
    retry: 1,
  })
  return { USDT: 1, TRX: data?.rate ? 1 / data.rate : undefined, isLoading }
}

/**
 * Wallet-style money headline: grey "$", bold digits that roll when the value
 * changes (NumberFlow, off under reduced motion). Skeleton while loading.
 */
export function BalanceHeadline({ value, loading, size = 'xl' }: { value: number | undefined, loading?: boolean, size?: 'xl' | 'l' }) {
  const text = size === 'xl' ? 'text-[56px] leading-[64px]' : 'text-[44px] leading-[52px]'
  if (loading || value === undefined)
    return <Skeleton className={cn('my-2 rounded-xl', size === 'xl' ? 'h-14 w-44' : 'h-11 w-36')} />
  return (
    <span className={cn('tabular inline-flex items-baseline font-bold tracking-tight', text)}>
      <span className="text-tg-hint">$</span>
      <NumberFlow value={value} format={{ minimumFractionDigits: moneyDigits(value), maximumFractionDigits: moneyDigits(value) }} willChange />
    </span>
  )
}

/** Animated plain amount (asset rows, token amounts). */
export function FlowAmount({ value, suffix, className }: { value: number, suffix?: string, className?: string }) {
  return (
    <NumberFlow
      className={cn('tabular', className)}
      value={value}
      suffix={suffix ? ` ${suffix}` : undefined}
      format={{ maximumFractionDigits: 4 }}
    />
  )
}

/** "Yesterday", "Today at 10:25", "November 8 at 10:25 AM", like Telegram Wallet. */
export function formatWalletDate(ts: number, locale?: string): string {
  const d = new Date(ts)
  const now = new Date()
  const time = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = (day(now) - day(d)) / 86_400_000
  if (diff === 0)
    return `Today at ${time}`
  if (diff === 1)
    return 'Yesterday'
  const date = d.toLocaleDateString(locale, { month: 'long', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
  return `${date} at ${time}`
}

/** Deterministic avatar for an address: hue from the address, two letters. */
export function AddressAvatar({ address }: { address: string }) {
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold text-white"
      style={{ background: `linear-gradient(135deg, hsl(${h} 70% 62%), hsl(${(h + 40) % 360} 70% 48%))` }}
      aria-hidden
    >
      {address.slice(1, 3).toUpperCase()}
    </span>
  )
}

const MotionCell = motion.create(Cell)

function HistoryRow({ tx, address }: { tx: TransactionItem, address: string }) {
  const { t, i18n } = useTranslation()
  const sent = isSentByWallet(tx.from, address)
  const counterparty = sent ? tx.to : tx.from
  return (
    <MotionCell
      variants={listStagger.item}
      before={<AddressAvatar address={counterparty} />}
      subtitle={formatWalletDate(tx.timestamp, i18n.language)}
      after={(
        <span className={cn('flex flex-col items-end', !sent && 'text-ds-success')}>
          <Text className="tabular">{`${sent ? '−' : '+'}${formatAmount(tx.amount, 2)} ${tx.token}`}</Text>
          <Text className={cn('text-[15px]', sent && 'text-tg-hint')}>
            {sent ? t('wallet.history.sent', 'Sent') : t('wallet.history.received', 'Received')}
          </Text>
        </span>
      )}
    >
      <span className="tabular">{truncateString(counterparty, 8)}</span>
    </MotionCell>
  )
}

/**
 * "transaction history" sheet: full-bleed card with rounded top like Telegram
 * Wallet. Skeleton rows while loading, Placeholder for empty and error.
 */
export function HistorySheet({ token, walletAddress, limit, footer }: { token: AVAILABLE_TOKENS, walletAddress: string, limit: number, footer?: ReactNode }) {
  const { t } = useTranslation()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['history', walletAddress, token, limit],
    queryFn: () => fetchTransactionList(walletAddress, token, { limit: limit * 2 }),
    select: list => list.filter(tx => tx.amount > 0.0001).slice(0, limit),
    retry: 1,
  })

  let body: ReactNode
  if (isLoading) {
    body = [0, 1, 2].map(i => (
      <Cell key={i} before={<Skeleton className="size-10 rounded-full" />} subtitle={<Skeleton className="mt-1 h-4 w-28" />}>
        <Skeleton className="h-5 w-24" />
      </Cell>
    ))
  }
  else if (isError) {
    body = (
      <Placeholder
        header={t('wallet.history.errorTitle', 'History is unavailable')}
        description={t('wallet.history.errorText', 'Your funds are safe. Check your connection and try again.')}
        action={<button type="button" className="text-[15px] text-tg-link" onClick={() => refetch()}>{t('batch.list.button.retry')}</button>}
      />
    )
  }
  else if (!data?.length) {
    body = (
      <Placeholder
        header={t('wallet.history.emptyTitle', 'No transactions yet')}
        description={t('wallet.history.emptyText', 'Tap Receive to get your address and deposit USDT.')}
      />
    )
  }
  else {
    body = data.map(tx => <HistoryRow key={tx.txid} tx={tx} address={walletAddress} />)
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={listStagger.container}
      key={`${isLoading}-${data?.length ?? 0}`}
      className="-mx-4 min-h-40 flex-1 rounded-t-[20px] bg-tg-section pb-[calc(var(--ds-safe-bottom)+16px)] pt-1"
    >
      <Section
        header={<Section.Header className="[&_*]:!normal-case">{t('wallet.history.title', 'transaction history')}</Section.Header>}
        className="[&>div]:!bg-transparent [&>div]:!shadow-none"
      >
        {body}
      </Section>
      {footer}
    </motion.div>
  )
}

/** Shared-element name: the coin icon morphs from the Home card into the asset detail header. */
export function coinTransitionName(token: AVAILABLE_TOKENS) {
  return { viewTransitionName: `coin-${token.toLowerCase()}` }
}
