import type { TFunction } from 'i18next'
import type { ReactNode } from 'react'
import type { TransactionItem } from '@/entities/transaction'
import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import NumberFlow from '@number-flow/react'
import { Avatar, Button, ButtonCell, Caption, Cell, Placeholder, Section, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Copy, ExternalLink, Repeat, Share } from 'lucide-react'
import { m } from 'motion/react'
import { Fragment, memo, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { getTransactionLink, getTronscanLink, useTransactionReceipt } from '@/entities/transaction'
import { sendPath } from '@/features/wallet-actions/transfer'
import { ROUTES } from '@/shared/constants/routes'
import { avatarGradient, avatarInitials } from '@/shared/lib/avatar-gradient'
import { shortAddress, useContactResolver } from '@/shared/lib/contacts'
import { useBalanceHidden } from '@/shared/lib/hide-balance'
import { listStagger, navigateForward } from '@/shared/lib/motion'
import { hapticImpact, openExternalLink, shareURL } from '@/shared/lib/telegram'
import { useLongPress } from '@/shared/lib/use-long-press'
import { cn } from '@/shared/lib/utils'
/**
 * Shared pieces of the Wallet-style screens (spec 005, skill gasless-ui):
 * the animated balance, address avatar, history rows, history sheet and the
 * transaction detail modal.
 */
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Skeleton } from '@/shared/ui/skeleton'
import { classifyTx, formatUsd, formatWalletDate, moneyDigits, TOKENS, useUsdPrices } from '../model'
import { TxDetail, txState, TxStatusChip } from './TxDetail'

/**
 * Wallet-style money headline: hint-coloured "$", bold digits that roll when the
 * value changes (NumberFlow, static under reduced motion). Skeleton while loading.
 */
export function BalanceHeadline({ value, loading, size = 'xl', dim, className }: { value: number | undefined, loading?: boolean, size?: 'xl' | 'm' | 's', dim?: boolean, className?: string }) {
  const { i18n } = useTranslation()
  // xl: the Home balance (48 bold, cents always shown at 60%, Walt "₴0.00");
  // m: the asset detail head (34); s: the "Your balance" card (28).
  const text = size === 'xl' ? 'walt-amount--hero' : size === 'm' ? 'walt-amount--m' : 'walt-amount--s'
  const digits = value === undefined ? 2 : moneyDigits(value)
  if (loading || value === undefined)
    return <Skeleton className={cn('my-1 rounded-input', size === 'xl' ? 'h-14 w-44' : 'h-10 w-36')} />
  return (
    <span className={cn('walt-amount tabular inline-flex items-baseline tracking-tight', text, className, dim && 'walt-amount--dim')}>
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
/**
 * A round 28/40/48 avatar for a bare address (no contact name): the same seeded
 * gradient the Send recipient step uses, so one person looks the same in the tray,
 * the Recent row and the history (forensic #6).
 */
export function AddressAvatar({ address, label, size = 40 }: { address: string, label?: string, size?: 28 | 40 | 48 }) {
  return (
    <span
      aria-hidden
      className={cn(
        'walt-initials flex shrink-0 items-center justify-center rounded-full',
        size === 28 ? 'walt-initials--xs size-7' : size === 40 ? 'walt-initials--s size-10' : 'size-12',
      )}
      // Generated per address, so it cannot be a token.
      style={{ background: avatarGradient(address) }}
    >
      {label ? avatarInitials(label) : null}
    </span>
  )
}

const MotionCell = m.create(Cell)

/**
 * The 40 pt history avatar (WALT-SYSTEM 12): the contact photo or initials when the
 * address book knows the counterparty, otherwise a direction glyph (received on a
 * green tint, sent on a neutral tint, exchange on an accent tint), with a 16 pt
 * token badge at the bottom right. `size` 64 is the detail-sheet hero.
 */
export function TxAvatar({ tx, address, exchangeAddress, size = 40, badge = true, pending }: { tx: TransactionItem, address: string, exchangeAddress?: string, size?: 40 | 72, badge?: boolean, pending?: boolean }) {
  const resolve = useContactResolver()
  const { sent, counterparty, isExchange } = classifyTx(tx, address, exchangeAddress)
  const contact = isExchange ? undefined : resolve(counterparty)
  const big = size === 72
  let face: ReactNode
  if (contact?.avatarUrl) {
    face = <Avatar size={big ? 96 : 40} src={contact.avatarUrl} alt="" className="!size-full" />
  }
  else if (contact) {
    face = <Avatar size={big ? 96 : 40} acronym={contact.name.slice(0, 2).toUpperCase()} className="walt-tx-glyph !size-full" />
  }
  else {
    face = (
      <span className={cn('flex size-full items-center justify-center rounded-full', big && 'walt-tx-glyph--l', isExchange ? 'bg-ds-accent-tint text-ds-accent [&>svg]:size-[18px]' : sent ? 'walt-tx-glyph' : 'walt-tx-glyph !bg-ds-success-bg !text-ds-success')}>
        {isExchange ? <ArrowLeftRight /> : sent ? <ArrowUpRight /> : <ArrowDownLeft />}
      </span>
    )
  }
  return (
    <span aria-hidden className={cn('relative block shrink-0', big ? 'size-[72px]' : 'size-10')}>
      {face}
      {badge && (
        // A 2 pt ring in the card colour, like Walt's network badges.
        <span className={cn('absolute flex rounded-full bg-tg-section p-[2px]', big ? '-bottom-1 -right-1' : '-bottom-1 -right-1')}>
          <img src={TOKENS[tx.token].icon} alt="" className={cn('rounded-full', big ? 'size-6' : 'size-4')} />
        </span>
      )}
      {/* GLASS-AND-LIFE C: an 8 pt accent dot pulses on a pending row until the status changes. */}
      {pending && <span className="walt-pulse absolute -right-0.5 -top-0.5" />}
    </span>
  )
}

/**
 * One history row (WALT-SYSTEM 12), the same on Home, the asset page and the
 * Activity tab: avatar; the contact name or the short address, and "Received ·
 * 14:02" under it; the signed amount (green when received) with its dollar
 * value under it. Tap opens the details.
 */
/** Rows younger than this ask the chain for their status (Pending / Failed pill); older rows are final. */
const LIVE_ROW_MS = 15 * 60_000

// Memoised (perf): a page re-render (sticky bar, next page loaded) no longer re-renders
// every row; a row updates when its own tx, prices, contacts or the hide toggle change.
export const HistoryRow = memo(HistoryRowImpl)

function HistoryRowImpl({ tx, address, exchangeAddress, onOpen, timeOnly, live }: { tx: TransactionItem, address: string, exchangeAddress?: string, onOpen: (tx: TransactionItem) => void, timeOnly?: boolean, live?: boolean }) {
  const { t, i18n } = useTranslation()
  const fresh = !!live && Date.now() - tx.timestamp < LIVE_ROW_MS
  const receipt = useTransactionReceipt(tx.txid, { enabled: fresh, pollUntil: tx.timestamp + LIVE_ROW_MS })
  const state = fresh ? txState(receipt) : undefined
  // Only pending and failed earn a pill; unknown keeps the dollar line (never "Failed").
  const pill = state === 'pending' || state === 'failed' ? state : undefined
  const resolve = useContactResolver()
  const { sent, counterparty, isExchange, isFeeLeg } = classifyTx(tx, address, exchangeAddress)
  const contact = isExchange ? undefined : resolve(counterparty)
  const hidden = useBalanceHidden()
  const amount = `${sent ? '−' : '+'}${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(tx.amount)} ${tx.token}`
  const price = useUsdPrices()[tx.token as AVAILABLE_TOKENS]
  const usd = price !== undefined ? formatUsd(tx.amount * price, i18n.language) : undefined
  // Forensic #4: the relay fee leg is its own row, and it is a network fee, never an exchange.
  const kind = isFeeLeg
    ? t('wallet.history.feeLeg', 'Network fee')
    : isExchange
      ? t('wallet.history.exchange', 'Exchange')
      : sent ? t('wallet.history.sent', 'Sent') : t('wallet.history.received', 'Received')
  const other = tx.token === 'USDT' ? 'TRX' : 'USDT'
  const time = new Date(tx.timestamp).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' })
  // Ungrouped (Home): the time today, otherwise the day, so "Received · Yesterday" fits one line.
  const when = timeOnly || new Date(tx.timestamp).toDateString() === new Date().toDateString()
    ? time
    : dayLabel(tx.timestamp, t, i18n.language)
  const detail = isExchange ? (sent ? `${tx.token} → ${other}` : `${other} → ${tx.token}`) : when
  // The fee leg's subtitle stays the honest direction ("Sent · 14:02"); the fee is the title.
  const subtitleKind = isFeeLeg ? (sent ? t('wallet.history.sent', 'Sent') : t('wallet.history.received', 'Received')) : kind
  const short = shortAddress(counterparty)
  const menu = useTxActions(tx, address, exchangeAddress)
  return (
    <>
      <MotionCell
        {...menu.press}
        Component="button"
        type="button"
        variants={listStagger.item}
        aria-label={`${hidden ? kind : `${kind} ${amount}`}, ${contact ? `${contact.name}, ` : ''}${short}, ${formatWalletDate(tx.timestamp, t, i18n.language)}`}
        before={<TxAvatar tx={tx} address={address} exchangeAddress={exchangeAddress} pending={pill === 'pending'} />}
        className="w-full !min-h-[60px] text-left"
        // WALT-SYSTEM 12: "Received · 14:02" / "Exchange · USDT → TRX" under the name.
        subtitle={<span className="tabular">{`${subtitleKind} · ${detail}`}</span>}
        // The amount (17 semibold, green when received) over its 13 hint fiat value.
        after={(
          <span className="flex shrink-0 flex-col items-end gap-0.5 whitespace-nowrap">
            <Text weight="2" className={cn('tabular !leading-5', sent ? '!text-ds-text' : '!text-ds-success')}><HiddenAmount>{amount}</HiddenAmount></Text>
            {pill
              ? <TxStatusChip state={pill} pulse={false} className="!leading-4" />
              : usd !== undefined && <Caption level="1" weight="3" className="tabular !leading-4 !text-ds-text-secondary"><HiddenAmount>{usd}</HiddenAmount></Caption>}
          </span>
        )}
        onClick={() => {
          hapticImpact('light')
          onOpen(tx)
        }}
      >
        <span className={cn('block truncate', !contact && !isExchange && !isFeeLeg && 'tabular')}>
          {isFeeLeg ? kind : isExchange ? t('wallet.history.exchangeService', 'Gasless exchange') : contact?.name ?? short}
        </span>
      </MotionCell>
      {menu.sheet}
    </>
  )
}

/**
 * Long-press on a history row (delight pack): after 450 ms (a move over 8 px
 * cancels it, so scrolling never opens it) an impact haptic and a sheet with
 * Copy tx hash, Send again (outgoing transfers: recipient and amount prefilled),
 * Share receipt and View on Tronscan. A normal tap still opens the details.
 */
export function useTxActions(tx: TransactionItem, address: string, exchangeAddress?: string) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const press = useLongPress(() => {
    hapticImpact('medium')
    setOpen(true)
  })
  const { sent, counterparty, isExchange } = classifyTx(tx, address, exchangeAddress)
  const close = () => setOpen(false)
  const act = (fn: () => void) => () => {
    hapticImpact('light')
    close()
    fn()
  }
  const rows = [
    {
      key: 'copy',
      icon: <Copy />,
      label: t('wallet.txMenu.copyHash', 'Copy transaction hash'),
      run: () => {
        void navigator.clipboard?.writeText(tx.txid).then(
          () => toast(t('send.copied', 'Copied'), { id: 'tx-hash-copied' }),
          () => {},
        )
      },
    },
    sent && !isExchange && {
      key: 'again',
      icon: <Repeat />,
      label: t('wallet.txMenu.sendAgain', 'Send again'),
      run: () => navigateForward(sendPath({ to: counterparty, amount: String(tx.amount), token: tx.token as 'USDT' | 'TRX' })),
    },
    {
      key: 'share',
      icon: <Share />,
      label: t('wallet.txMenu.share', 'Share receipt'),
      run: () => shareURL(getTransactionLink(tx.txid)),
    },
    {
      key: 'tronscan',
      icon: <ExternalLink />,
      label: t('wallet.txMenu.tronscan', 'View on Tronscan'),
      run: () => openExternalLink(getTronscanLink(tx.txid)),
    },
  ].filter(Boolean) as Array<{ key: string, icon: ReactNode, label: string, run: () => void }>
  const sheet = (
    <FloatingSheet
      className="walt-sheet !bg-ds-bg"
      open={open}
      onOpenChange={o => !o && close()}
      title={t('wallet.txMenu.title', 'Transaction')}
    >
      <div data-testid="tx-actions" className="px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0">
        <Section>
          {rows.map(r => (
            <Cell
              key={r.key}
              Component="button"
              type="button"
              data-tx-action={r.key}
              className="w-full text-left"
              before={<span aria-hidden className="flex size-7 items-center justify-center text-ds-link [&>svg]:size-5">{r.icon}</span>}
              onClick={act(r.run)}
            >
              {r.label}
            </Cell>
          ))}
        </Section>
      </div>
    </FloatingSheet>
  )
  return { press, sheet }
}

/**
 * Wraps history rows. They render in place, never staggered in (owner 2026-12-04: the
 * first-paint stagger "reads as a jump"; KEEP-LIST M5). `skip` is kept for callers.
 */
export function HistoryStagger({ children }: { children: ReactNode, skip?: boolean }) {
  return (
    <m.div initial={false} animate="show" variants={listStagger.container}>
      {children}
    </m.div>
  )
}

/** One ghost row in the live row's rhythm: 40 circle, 60 tall, 110/70 bars left, 56/40 right, 6 apart. */
function GhostRow() {
  return (
    <span className="flex h-[60px] items-center gap-4 px-4">
      <span className="walt-ghost walt-ghost--round size-10 shrink-0" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="walt-ghost h-3.5 w-[110px]" />
        <span className="walt-ghost h-3 w-[70px]" />
      </span>
      <span className="flex flex-col items-end gap-1.5">
        <span className="walt-ghost h-3.5 w-14" />
        <span className="walt-ghost h-3 w-10" />
      </span>
    </span>
  )
}

/** Skeleton rows in the final row shape (Walt ref-34): faint bars with a 1.2 s sweep. */
export function HistorySkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <span aria-hidden className="walt-shimmer block">
      {Array.from({ length: rows }, (_, i) => <GhostRow key={i} />)}
    </span>
  )
}

/**
 * Empty history (Walt ref-35): a centred sticker, "No transactions yet", the hint,
 * and an optional action (Receive USDT). Sits inside the history card.
 */
export function HistoryEmpty({ title, text, action }: { title?: ReactNode, text: ReactNode, action?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <span className="relative flex min-h-[330px] flex-col items-center px-4 pb-6 pt-10 text-center">
      {/* Faint ghost rows behind the sticker (ref-35). */}
      <span aria-hidden className="walt-empty-ghosts pointer-events-none absolute inset-0 overflow-hidden">
        {[0, 1, 2, 3, 4].map(i => <GhostRow key={i} />)}
      </span>
      <span className="relative flex flex-col items-center">
        <Sticker name={STICKER_FOR.activityEmpty} size={112} />
        <Text Component="h2" className="walt-empty-title mt-3">{title ?? t('wallet.history.emptyTitle', 'No transactions yet')}</Text>
        <Text className="walt-empty-text max-w-[300px]">{text}</Text>
      </span>
      {action && <span className="relative mt-4 flex w-full flex-col">{action}</span>}
    </span>
  )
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
    body = <HistoryEmpty text={emptyText ?? t('wallet.history.emptyText', { defaultValue: 'Receive {{token}} to get started.', token })} action={emptyAction} />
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
  // Rows sit on the sheet itself; hairlines start at the text column (72).
  const sectionClass = 'walt-history-sheet [&>div]:!bg-transparent [&>div]:!shadow-none [&>div>div]:!bg-transparent [&>div>div]:!shadow-none [&_hr]:!ml-[72px]'
  const rows = Array.isArray(body) ? body : [<Fragment key="body">{body}</Fragment>]
  // "See all" is the last cell of the card, so the Section draws its hairline above it.
  const footerRow = footer ? [<Fragment key="footer">{footer}</Fragment>] : []

  return (
    // The sheet runs to the screen bottom, behind the tab bar: it cancels the page's
    // bottom padding (MainLayout) and carries it inside instead, so no page-colour band shows.
    <div className="-mx-4 -mb-[calc(var(--ds-safe-bottom)+24px+var(--ds-tabbar-space,0px))] min-h-40 flex-1 rounded-t-card bg-tg-section pb-[calc(var(--ds-safe-bottom)+40px+var(--ds-tabbar-space,0px))] pt-1">
      <HistoryStagger skip={isLoading}>
        {groups.length > 0
          ? (
              <>
                {/* Walt ref-32: date groups only, no list title above them. */}
                {toolbar}
                {groups.map(g => (
                  <Section key={g.label} header={<Section.Header className="[&_*]:!normal-case">{g.label}</Section.Header>} className={sectionClass}>
                    {g.rows.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} timeOnly tx={tx} address={walletAddress} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
                  </Section>
                ))}
              </>
            )
          : (
              <Section
                header={title === null ? undefined : <Section.Header className="[&_*]:!normal-case">{title ?? t('wallet.history.title', 'Transaction history')}</Section.Header>}
                // Dividers start at the text column, after the 40 pt avatar (Telegram Wallet).
                className={sectionClass}
              >
                {/* No null children: TGUI Section draws a divider after each child, even an empty one. */}
                {[...(toolbar ? [<Fragment key="toolbar">{toolbar}</Fragment>] : []), ...rows, ...(isLoading ? [] : footerRow)]}
              </Section>
            )}
      </HistoryStagger>
      {groups.length > 0 && footer}
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={walletAddress} exchangeAddress={exchangeAddress} />
    </div>
  )
}

/**
 * The transaction detail sheet every history row opens (WALT-SYSTEM 12): the
 * amount hero with compact round actions under it (Send again / Exchange again,
 * Share, Tronscan), the on-chain status timeline and the details. No full-width
 * pills: the sheet is as tall as its content.
 */
export function TxDetailSheet({ tx, onClose, walletAddress, exchangeAddress }: { tx: TransactionItem | null, onClose: () => void, walletAddress: string, exchangeAddress?: string }) {
  const { t, i18n } = useTranslation()
  const resolve = useContactResolver()
  const prices = useUsdPrices()
  // Keeps the last row while the sheet animates out.
  const [shown, setShown] = useState(tx)
  if (tx && tx !== shown)
    setShown(tx)
  let detail: ReactNode = null
  if (shown) {
    const { sent, counterparty, isExchange } = classifyTx(shown, walletAddress, exchangeAddress)
    const contact = isExchange ? undefined : resolve(counterparty)
    const title = isExchange ? t('wallet.history.exchangeService', 'Gasless exchange') : contact?.name ?? shortAddress(counterparty)
    const price = prices[shown.token as AVAILABLE_TOKENS]
    const usd = price !== undefined ? formatUsd(shown.amount * price, i18n.language) : undefined
    const amountText = `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(shown.amount)} ${shown.token}`
    const share = () => shareURL(
      getTransactionLink(shown.txid),
      sent ? t('activity.detail.shareSent', { defaultValue: 'I sent {{amount}} on TRON', amount: amountText }) : t('activity.detail.shareReceived', { defaultValue: 'I received {{amount}} on TRON', amount: amountText }),
    )
    const again = isExchange
      ? { kind: 'exchange' as const, run: () => navigateForward(ROUTES.WALLET_EXCHANGE) }
      : sent
        // The same recipient and amount, as an editable draft: nothing is signed from here.
        ? { kind: 'send' as const, run: () => navigateForward(sendPath({ token: shown.token as 'USDT' | 'TRX', to: shown.to, label: contact?.name, amount: shown.amount.toFixed(6).replace(/\.?0+$/, '') })) }
        : null
    detail = (
      <TxDetail
        key={shown.txid}
        tx={shown}
        sent={sent}
        isExchange={isExchange}
        title={title}
        contactName={contact?.name}
        usd={usd}
        again={again}
        onShare={share}
        walletAddress={walletAddress}
        exchangeAddress={exchangeAddress}
        avatar={<TxAvatar tx={shown} address={walletAddress} exchangeAddress={exchangeAddress} size={72} />}
      />
    )
  }
  return (
    <FloatingSheet
      className="walt-sheet !bg-ds-bg"
      open={!!tx}
      onOpenChange={o => !o && onClose()}
      title={t('transaction.details', 'Transaction details')}
    >
      {detail}
    </FloatingSheet>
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
