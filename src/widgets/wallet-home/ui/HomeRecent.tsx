import type { ForwardedRef } from 'react'
import type { TransactionItem } from '@/entities/transaction'
import { useQueries } from '@tanstack/react-query'
import { Button, Cell, Section, Subheadline, Tappable } from '@telegram-apps/telegram-ui'
import { AnimatePresence, LayoutGroup, m } from 'motion/react'
import { forwardRef, memo, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchTransactionStatus } from '@/entities/transaction'
import { useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { shortAddress, useContactResolver } from '@/shared/lib/contacts'
import { useBalanceHidden } from '@/shared/lib/hide-balance'
import { numberFormat } from '@/shared/lib/intl'
import { DURATION, EASE_IOS, navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { useArrivedTxId } from '../arrived'
import { classifyTx, useExchangeAddress, useRecentActivity } from '../model'
import { MAX_RECENT_ROWS, pinPending, relativeTime } from '../recent'
import { TxAvatar, TxDetailSheet, useTxActions } from './shared'

/** A row younger than this may still be outside a block: ask the full node. */
const PENDING_WINDOW_MS = 3 * 60_000

const MotionCell = m.create(Cell)

interface RecentRowProps { tx: TransactionItem, pending: boolean, address: string, exchangeAddress?: string, onOpen: (tx: TransactionItem) => void }

// Memoised (perf); the ref reaches the row so AnimatePresence popLayout can measure it.
const RecentRow = memo(forwardRef<HTMLElement, RecentRowProps>(RecentRowImpl))

/**
 * The row fade is a FIRST-PAINT effect. Home remounts after every flow (send, receive,
 * exchange), and replaying the fade made the whole list blink for ~150 ms on the way
 * back (owner, 2026-12-05). Module scope on purpose: it survives the remount.
 */
let listEntered = false

function RecentRowImpl({ tx, pending, address, exchangeAddress, onOpen }: RecentRowProps, ref: ForwardedRef<HTMLElement>) {
  const { t, i18n } = useTranslation()
  const resolve = useContactResolver()
  const hidden = useBalanceHidden()
  const { sent, counterparty, isExchange, isFeeLeg } = classifyTx(tx, address, exchangeAddress)
  const contact = isExchange ? undefined : resolve(counterparty)
  // Forensic #4: a relay fee leg is a network fee, never "Gasless exchange".
  const name = isFeeLeg
    ? t('wallet.history.feeLeg', 'Network fee')
    : isExchange ? t('wallet.history.exchangeService', 'Gasless exchange') : contact?.name ?? shortAddress(counterparty)
  const amount = `${sent ? '−' : '+'}${numberFormat(i18n.language, { maximumFractionDigits: 2 }).format(tx.amount)} ${tx.token}`
  const when = relativeTime(tx.timestamp, Date.now(), i18n.language, t)
  const menu = useTxActions(tx, address, exchangeAddress)
  // Money arrived: the new row slides in from above and flashes green once.
  const arrived = useArrivedTxId() === tx.txid
  // Fade in only the first time Home paints this session; after a flow, rows are
  // already there and must appear at full opacity (no blink).
  const [enter] = useState(() => {
    const first = !listEntered
    listEntered = true
    return first
  })
  return (
    <>
      <MotionCell
        ref={ref}
        {...menu.press}
        layout="position"
        initial={arrived ? { opacity: 0, y: -16 } : enter ? { opacity: 0 } : false}
        animate={{ opacity: 1, y: 0 }}
        data-arrived={arrived || undefined}
        exit={{ opacity: 0 }}
        transition={{ duration: DURATION.base, ease: EASE_IOS }}
        Component="button"
        type="button"
        aria-label={`${hidden ? '' : `${amount}, `}${name}, ${pending ? t('home.recent.pending', 'Pending…') : when}`}
        className={cn('hl-row-56 w-full text-left', arrived && 'tx-arrived')}
        before={(
          <span className="relative block">
            <TxAvatar tx={tx} address={address} exchangeAddress={exchangeAddress} />
            {pending && <span aria-hidden className="hl-pending-dot" />}
          </span>
        )}
        subtitle={<span className={cn('hl-row-sub tabular', pending && '!text-ds-link')}>{pending ? t('home.recent.pending', 'Pending…') : when}</span>}
        after={<span className={cn('hl-row-amount whitespace-nowrap', sent ? 'text-ds-text' : 'text-ds-success')}><HiddenAmount>{amount}</HiddenAmount></span>}
        onClick={() => {
          hapticImpact('light')
          onOpen(tx)
        }}
      >
        <span className={cn('hl-row-title block truncate', !contact && !isExchange && !isFeeLeg && 'tabular')}>{name}</span>
      </MotionCell>
      {menu.sheet}
    </>
  )
}

function SkeletonRow() {
  return (
    <span className="flex h-14 items-center gap-3 px-4">
      <span className="walt-ghost walt-ghost--round size-10 shrink-0" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="walt-ghost h-3.5 w-[110px]" />
        <span className="walt-ghost h-3 w-[60px]" />
      </span>
      <span className="walt-ghost h-3.5 w-16" />
    </span>
  )
}

/**
 * Home history teaser (GLASS-AND-LIFE F): "Recent activity · See all", at most 3
 * compact rows in one r20 card, pending pinned on top with a pulse. No history:
 * one inline row (sticker, two lines, a Receive pill) instead of a card. The
 * Activity tab owns the full list.
 */
export function HomeRecent() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const recent = useRecentActivity(wallet.address, 30)
  const exchangeAddress = useExchangeAddress()
  const [open, setOpen] = useState<TransactionItem | null>(null)
  const [now] = useState(() => Date.now())

  // Memoised on the (now stable) items array: a fresh `queries` array per render made
  // React Query reconcile its observers on every commit, and a fresh `rows` array
  // re-rendered all three rows for nothing.
  const young = useMemo(
    () => (recent.items ?? []).filter(tx => now - tx.timestamp < PENDING_WINDOW_MS).slice(0, MAX_RECENT_ROWS),
    [recent.items, now],
  )
  const statuses = useQueries({
    queries: young.map(tx => ({
      queryKey: ['tx-status', tx.txid],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchTransactionStatus(tx.txid, signal),
      refetchInterval: (q: { state: { data?: string } }) => (q.state.data === 'pending' ? 3000 : false),
    })),
  })
  const pendingKey = young.map((tx, i) => (statuses[i]?.data === 'pending' ? tx.txid : '')).join(',')
  const rows = useMemo(() => {
    const pendingIds = new Set(pendingKey.split(',').filter(Boolean))
    return pinPending((recent.items ?? []).map(tx => ({ tx, pending: pendingIds.has(tx.txid) })))
  }, [recent.items, pendingKey])

  // 44 pt hit area without growing the header: the header is baseline-aligned and its height
  // is part of Home's pixel parity, so the extra 24 pt is taken as padding and given back as
  // negative margin.
  const seeAll = (
    <Tappable Component="button" type="button" className="-my-3 flex min-h-11 items-center rounded-pill px-1 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent" onClick={() => navigateForward(ROUTES.ACTIVITY)}>
      <Subheadline className="text-ds-link">{t('wallet.history.seeAll', 'See all')}</Subheadline>
    </Tappable>
  )
  const head = (
    <div className="hl-recent-head">
      <Subheadline Component="h2" className="text-ds-text-secondary">{t('home.recent.title', 'Recent activity')}</Subheadline>
      {seeAll}
    </div>
  )

  // A fetch in flight is not an empty list: swapping to the empty card (64 pt) and
  // back (195 pt) while Home's mount-time refresh runs was the list "blink" the
  // owner saw on the way back from a send (2026-12-05). Hold the shape instead.
  const refreshing = (recent.isLoading || recent.isFetching) && !rows.length

  if (recent.isError && !rows.length && !refreshing)
    return null

  if (!recent.isLoading && !refreshing && !rows.length) {
    return (
      <div className="flex min-h-16 items-center gap-3 px-1" data-testid="home-recent-empty">
        <Sticker name={STICKER_FOR.activityEmpty} size={40} loop="once" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="hl-row-title text-ds-text">{t('home.recent.emptyTitle', 'No activity yet')}</span>
          <span className="hl-row-sub">{t('home.recent.emptyText', 'Your transfers will appear here')}</span>
        </span>
        <Button mode="bezeled" size="s" className="!min-h-11 !rounded-full" onClick={() => navigateForward(receivePath('empty_state'))}>
          {t('wallet.button.receive', 'Receive')}
        </Button>
      </div>
    )
  }

  return (
    <section aria-label={t('home.recent.title', 'Recent activity')} className="hl-recent">
      {head}
      <div className="hl-card">
        {refreshing || recent.isLoading
          ? <span aria-hidden className="walt-shimmer block">{[0, 1, 2].map(i => <SkeletonRow key={i} />)}</span>
          : (
              <Section className="[&>div]:!bg-transparent [&>div]:!shadow-none">
                <LayoutGroup>
                  <AnimatePresence initial={false} mode="popLayout">
                    {rows.map(r => <RecentRow key={`${r.tx.txid}:${r.tx.from}:${r.tx.to}:${r.tx.amount}`} tx={r.tx} pending={r.pending} address={wallet.address} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
                  </AnimatePresence>
                </LayoutGroup>
              </Section>
            )}
      </div>
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={wallet.address} exchangeAddress={exchangeAddress} />
    </section>
  )
}
