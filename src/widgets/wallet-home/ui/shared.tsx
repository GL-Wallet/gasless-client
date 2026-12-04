/**
 * Shared pieces of the Wallet-style screens (spec 005, skill gasless-ui):
 * the animated balance, address avatar, history rows, history sheet and the
 * transaction detail modal.
 */
import type { TransactionItem } from '@/entities/transaction'
import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import type { TFunction } from 'i18next'
import type { ReactNode } from 'react'
import { isSentByWallet, Transaction } from '@/entities/transaction'
import { useBalanceHidden } from '@/shared/lib/hide-balance'
import { listStagger } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { truncateString } from '@/shared/utils/truncateString'
import NumberFlow from '@number-flow/react'
import { Avatar, Button, ButtonCell, Caption, Cell, Modal, Placeholder, Section, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react'
import { m } from 'motion/react'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatUsd, formatWalletDate, moneyDigits, useUsdPrices } from '../model'

/**
 * Wallet-style money headline: hint-coloured "$", bold digits that roll when the
 * value changes (NumberFlow, static under reduced motion). Skeleton while loading.
 */
export function BalanceHeadline({ value, loading, size = 'xl', dim }: { value: number | undefined, loading?: boolean, size?: 'xl' | 'm' | 's', dim?: boolean }) {
  const { i18n } = useTranslation()
  // xl: the Home balance (48 bold, cents always shown at 60%, Walt "₴0.00");
  // m: the asset detail head (34); s: the "Your balance" card (28).
  const text = size === 'xl' ? 'walt-amount--hero' : size === 'm' ? 'walt-amount--m' : 'walt-amount--s'
  const digits = size === 'xl' || value === undefined ? 2 : moneyDigits(value)
  if (loading || value === undefined)
    return <Skeleton className={cn('my-1 rounded-xl', size === 'xl' ? 'h-14 w-44' : 'h-10 w-36')} />
  return (
    <span className={cn('walt-amount tabular inline-flex items-baseline tracking-tight', text, dim && 'walt-amount--dim')}>
      <span className="text-ds-text-secondary">$</span>
      <NumberFlow
        value={value}
        locales={i18n.language}
        format={{ minimumFractionDigits: digits, maximumFractionDigits: digits }}
        respectMotionPreference
      />
    </span>
  )
}

/** Animated plain amount (asset rows, token amounts). */
export function FlowAmount({ value, suffix, className }: { value: number, suffix?: string, className?: string }) {
  const { i18n } = useTranslation()
  return (
    <NumberFlow
      className={cn('tabular', className)}
      value={value}
      locales={i18n.language}
      suffix={suffix ? ` ${suffix}` : undefined}
      format={{ maximumFractionDigits: 4 }}
      respectMotionPreference
    />
  )
}

/** Deterministic avatar for an address: hue from the address, two letters. */
export function AddressAvatar({ address, size = 40 }: { address: string, size?: 28 | 40 | 48 }) {
  let h = 0
  for (const ch of address) h = (h * 31 + ch.charCodeAt(0)) % 360
  return (
    <Avatar
      size={size}
      acronym={address.slice(1, 3).toUpperCase()}
      className="shrink-0 [&_*]:!text-white"
      // Generated per address, so it cannot be a token. White text stays >= 3:1 (large, bold).
      style={{ background: `linear-gradient(135deg, hsl(${h} 60% 52%), hsl(${(h + 40) % 360} 65% 40%))` }}
      aria-hidden
    />
  )
}

/** One history row: avatar, short counterparty, date, signed amount. Tap opens the details. */
const MotionCell = m.create(Cell)

/** History rows stagger in once per app session (first paint, M5). */
let historyStaggered = false

export function HistoryRow({ tx, address, exchangeAddress, onOpen, timeOnly }: { tx: TransactionItem, address: string, exchangeAddress?: string, onOpen: (tx: TransactionItem) => void, timeOnly?: boolean }) {
  const { t, i18n } = useTranslation()
  const sent = isSentByWallet(tx.from, address)
  const counterparty = sent ? tx.to : tx.from
  const isExchange = !!exchangeAddress && counterparty === exchangeAddress
  const hidden = useBalanceHidden()
  const amount = `${sent ? '−' : '+'}${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(tx.amount)} ${tx.token}`
  const price = useUsdPrices()[tx.token as AVAILABLE_TOKENS]
  const usd = price !== undefined ? formatUsd(tx.amount * price, i18n.language) : undefined
  const kind = isExchange
    ? t('wallet.history.exchange', 'Exchange')
    : sent ? t('wallet.history.sent', 'Sent') : t('wallet.history.received', 'Received')
  return (
    <MotionCell
      Component="button"
      type="button"
      variants={listStagger.item}
      className="w-full text-left"
      aria-label={`${hidden ? kind : `${kind} ${amount}`}, ${truncateString(counterparty, 8)}, ${formatWalletDate(tx.timestamp, t, i18n.language)}`}
      // Direction, not initials: letters cut from an address mean nothing (contact
      // avatars replace this once the address book lands).
      before={(
        <Avatar
          size={40}
          aria-hidden
          className={cn('shrink-0', isExchange ? '!bg-ds-accent !text-ds-on-accent' : sent ? 'walt-dir-avatar' : '!bg-ds-success/15 !text-ds-success')}
        >
          {isExchange ? <ArrowLeftRight className="size-5" /> : sent ? <ArrowUpRight className="size-5" /> : <ArrowDownLeft className="size-5" />}
        </Avatar>
      )}
      // Walt (pattern 12): "Sent · 4:32 PM" under the name; the amount over its fiat value.
      subtitle={(
        <span className="text-ds-text-secondary">
          {kind}
          {' · '}
          {timeOnly ? new Date(tx.timestamp).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' }) : formatWalletDate(tx.timestamp, t, i18n.language)}
        </span>
      )}
      after={(
        // Walt pattern 12: 17 semibold over a 13 regular hint, 2 pt apart; one spoiler per line.
        <span className="flex shrink-0 flex-col items-end gap-0.5 whitespace-nowrap">
          <Text weight="2" className={cn('tabular !leading-5', !sent && '!text-ds-success')}><HiddenAmount>{amount}</HiddenAmount></Text>
          {usd !== undefined && <Caption level="1" weight="3" className="tabular !leading-4 !text-ds-text-secondary"><HiddenAmount>{usd}</HiddenAmount></Caption>}
        </span>
      )}
      onClick={() => {
        hapticImpact('light')
        onOpen(tx)
      }}
    >
      <span className="tabular">{isExchange ? t('wallet.history.exchangeService', 'Gasless exchange') : truncateString(counterparty, 8)}</span>
    </MotionCell>
  )
}

function HistorySkeleton({ rows = 3 }: { rows?: number }) {
  return Array.from({ length: rows }, (_, i) => (
    // Walt ref-03: a 40 pt circle and two bars, 12 pt over 10 pt.
    <Cell key={i} className="walt-row-52" before={<Skeleton className="size-10 rounded-full" />} subtitle={<Skeleton className="mt-1.5 h-2.5 w-20 rounded-full" />} after={<Skeleton className="h-3 w-12 rounded-full" />}>
      <Skeleton className="h-3 w-28 rounded-full" />
    </Cell>
  ))
}

export interface HistorySheetProps {
  walletAddress: string
  token: AVAILABLE_TOKENS
  items: TransactionItem[] | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  /** Shown in the empty state, e.g. a Receive button. */
  emptyAction?: ReactNode
  /** "See all" or "Show more". */
  footer?: ReactNode
  /** Section title; default "Transaction history". */
  title?: ReactNode
  /** Empty state text; default "Receive {token} to get started." */
  emptyText?: ReactNode
  /** Rows with this counterparty are labelled "Exchange". */
  exchangeAddress?: string
  /** Rendered above the rows (filters). */
  toolbar?: ReactNode
  /** Group rows under day headers (Today, Yesterday, Dec 2), times in rows (Walt history). */
  groupByDay?: boolean
}

function dayLabel(ts: number, t: TFunction, locale: string) {
  const d = new Date(ts)
  const now = new Date()
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86_400_000)
  if (diff === 0)
    return t('wallet.date.todayTitle', 'Today')
  if (diff === 1)
    return t('wallet.date.yesterday', 'Yesterday')
  return d.toLocaleDateString(locale, { month: 'long', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
}

/**
 * "Transaction history" sheet: full-bleed surface with a rounded top, like
 * Telegram Wallet. Skeleton rows while loading, Placeholder for empty and error.
 * Rows open the transaction details in a TGUI Modal.
 */
export function HistorySheet({ walletAddress, token, items, isLoading, isError, onRetry, emptyAction, footer, title, emptyText, exchangeAddress, toolbar, groupByDay }: HistorySheetProps) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState<TransactionItem | null>(null)

  let body: ReactNode
  if (isLoading) {
    body = <HistorySkeleton />
  }
  else if (isError && !items?.length) {
    body = (
      <Placeholder
        header={t('wallet.history.errorTitle', 'History is unavailable')}
        description={<span className="text-ds-text-secondary">{t('wallet.history.errorText', 'Your funds are safe. Check your connection and try again.')}</span>}
        action={<Button mode="bezeled" size="l" onClick={onRetry}>{t('shared.error.retry', 'Try again')}</Button>}
      />
    )
  }
  else if (!items?.length) {
    body = (
      <Placeholder
        header={t('wallet.history.emptyTitle', 'No transactions yet')}
        description={<span className="text-ds-text-secondary">{emptyText ?? t('wallet.history.emptyText', { defaultValue: 'Receive {{token}} to get started.', token })}</span>}
        action={emptyAction}
      >
        <Sticker name={STICKER_FOR.activityEmpty} size={64} />
      </Placeholder>
    )
  }
  else {
    body = items.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} tx={tx} address={walletAddress} exchangeAddress={exchangeAddress} onOpen={setOpen} />)
  }
  const groups: { label: string, rows: TransactionItem[] }[] = []
  if (groupByDay && !isLoading && items?.length && Array.isArray(body)) {
    for (const tx of items) {
      const label = dayLabel(tx.timestamp, t, i18n.language)
      const last = groups.at(-1)
      if (last?.label === label)
        last.rows.push(tx)
      else
        groups.push({ label, rows: [tx] })
    }
  }
  const sectionClass = 'walt-hairlines [&>div]:!bg-transparent [&>div]:!shadow-none [&>div>div]:!bg-transparent [&>div>div]:!shadow-none'
  // 13 pt hint headers, 16 pt inset, 6 pt above the rows (Walt).
  const header = (text: ReactNode, top?: boolean) => <Section.Header className={cn('walt-caption-header', top && '!pt-5')}>{text}</Section.Header>

  return (
    // The sheet runs to the screen bottom, behind the tab bar: it cancels the page's
    // bottom padding (MainLayout) and carries it inside instead, so no page-colour band shows.
    <div className="-mx-4 -mb-[calc(var(--ds-safe-bottom)+24px+var(--ds-tabbar-space,0px))] min-h-40 flex-1 rounded-t-[20px] bg-tg-section pb-[calc(var(--ds-safe-bottom)+40px+var(--ds-tabbar-space,0px))] pt-1">
      <m.div
        initial={historyStaggered || isLoading ? false : 'hidden'}
        animate="show"
        variants={listStagger.container}
        onAnimationComplete={() => {
          historyStaggered = true
        }}
      >
        {groups.length > 0
          ? (
              <>
                {/* Walt ref-32: date groups only, no list title above them. */}
                {toolbar}
                {groups.map(g => (
                  <Section key={g.label} header={header(g.label, true)} className={sectionClass}>
                    {g.rows.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} timeOnly tx={tx} address={walletAddress} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
                  </Section>
                ))}
              </>
            )
          : (
              <Section
                header={title === null ? undefined : header(title ?? t('wallet.history.title', 'Transaction history'))}
                // Dividers start at the text column, after the 40 px avatar (Telegram Wallet).
                className={sectionClass}
              >
                {/* No null children: TGUI Section draws a divider after each child, even an empty one. */}
                {toolbar ? [<Fragment key="toolbar">{toolbar}</Fragment>, ...(Array.isArray(body) ? body : [<Fragment key="body">{body}</Fragment>])] : body}
              </Section>
            )}
      </m.div>
      {footer}
      <Modal
        className="!bg-ds-bg"
        open={!!open}
        onOpenChange={o => !o && setOpen(null)}
        header={<ModalHeader>{t('transaction.details', 'Transaction details')}</ModalHeader>}
      >
        {open && <Transaction transaction={open} walletAddress={walletAddress} />}
      </Modal>
    </div>
  )
}

/** Footer button of the history sheet ("See all", "Show more"). */
export function HistoryFooterButton({ children, onClick, loading }: { children: ReactNode, onClick: () => void, loading?: boolean }) {
  return (
    // Walt: a full 44 pt tap row, 15 pt accent label.
    <ButtonCell onClick={onClick} disabled={loading} className="!min-h-11 justify-center">
      <Subheadline className="text-ds-link">{children}</Subheadline>
    </ButtonCell>
  )
}
