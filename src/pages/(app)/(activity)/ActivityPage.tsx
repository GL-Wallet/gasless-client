import type { ReactNode } from 'react'
import type { TransactionItem } from '@/entities/transaction'
import type { ContactResolver } from '@/shared/lib/contacts'
import type { ActivityFilter } from '@/widgets/wallet-home/model'
import NumberFlow from '@number-flow/react'
import { Button, Caption, Card, Cell, Chip, IconButton, LargeTitle, SegmentedControl, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { Layers, Search, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { SentRequestsSection } from '@/features/social/ui/SentRequestsSection'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useContactResolver } from '@/shared/lib/contacts'
import { dateTimeFormat } from '@/shared/lib/intl'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { SearchField } from '@/shared/ui/form'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { classifyTx, formatUsd, HistoryEmpty, HistoryRow, HistorySkeleton, HistoryStagger, TxDetailSheet } from '@/widgets/wallet-home'
import { moneyDigits, useActivity, useExchangeAddress, useUsdPrices } from '@/widgets/wallet-home/model'
import './activity-life.css'

function matches(filter: ActivityFilter, tx: TransactionItem, address: string, exchangeAddress?: string) {
  const { sent, isExchange } = classifyTx(tx, address, exchangeAddress)
  switch (filter) {
    case 'all': return true
    case 'exchange': return isExchange
    case 'sent': return sent && !isExchange
    case 'received': return !sent && !isExchange
  }
}

/** Search: the contact name, the counterparty address, the amount ("25", "74.25") or the hash. */
function matchesQuery(q: string, tx: TransactionItem, address: string, resolve: ContactResolver) {
  if (!q)
    return true
  const { counterparty } = classifyTx(tx, address)
  const needle = q.toLowerCase().replace(',', '.')
  const name = resolve(counterparty)?.name?.toLowerCase() ?? ''
  return name.includes(needle)
    || counterparty.toLowerCase().includes(needle)
    || tx.txid.toLowerCase().startsWith(needle)
    || String(tx.amount).startsWith(needle)
    || tx.token.toLowerCase() === needle
}

function dayKey(ts: number) {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** "Today", "Yesterday", "Monday, December 1" (year only when not this year). */
function useDayLabel() {
  const { t, i18n } = useTranslation()
  return (key: number) => {
    const today = dayKey(Date.now())
    const diff = Math.round((today - key) / 86_400_000)
    if (diff === 0)
      return t('activity.day.today', 'Today')
    if (diff === 1)
      return t('wallet.date.yesterday', 'Yesterday')
    const d = new Date(key)
    const label = dateTimeFormat(i18n.language, {
      weekday: diff < 7 ? 'long' : undefined,
      month: 'long',
      day: 'numeric',
      ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
    }).format(d)
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
}

function groupByDay(items: TransactionItem[]) {
  const groups: { key: number, items: TransactionItem[] }[] = []
  for (const tx of items) {
    const key = dayKey(tx.timestamp)
    const last = groups[groups.length - 1]
    if (last?.key === key)
      last.items.push(tx)
    else groups.push({ key, items: [tx] })
  }
  return groups
}

function scroller() {
  return document.getElementById('root')
}

/**
 * One day: the header outside the card (it scrolls with it, owner 2026-12-04),
 * one inset card of rows (WALT-SYSTEM 12). Dividers start at the text column.
 */
function DaySection({ title, children }: { title: ReactNode, children: ReactNode }) {
  return (
    <InsetSection header={title} className="act-day [&_hr]:ml-[72px]">
      {children}
    </InsetSection>
  )
}

/** Walt ref-34: the real section header, shimmer only on the rows. */
function ActivitySkeleton() {
  const { t } = useTranslation()
  return (
    <div aria-busy className="flex flex-col gap-4">
      <InsetSection header={t('activity.day.today', 'Today')}>
        <HistorySkeleton rows={4} />
      </InsetSection>
      <InsetSection header={t('wallet.date.yesterday', 'Yesterday')}>
        <HistorySkeleton rows={2} />
      </InsetSection>
    </div>
  )
}

/** First millisecond of the current month, local time: the window the strip counts. */
function monthStart(now = Date.now()) {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
}

/**
 * This month's money in and out, in USD, from the page already in memory (no request:
 * the same loaded items the list shows). A swap only moves money inside the wallet and
 * a relay fee is not a transfer, so neither is counted as in or out. TRX needs the
 * exchange rate (already fetched by the rows); until it is there the TRX legs wait and
 * the figures roll up when it lands.
 */
function useMonthTotals(items: TransactionItem[] | undefined, address: string, exchangeAddress?: string) {
  const trxUsd = useUsdPrices().TRX
  return useMemo(() => {
    const start = monthStart()
    let received = 0
    let sent = 0
    let count = 0
    for (const tx of items ?? []) {
      if (tx.timestamp < start)
        continue
      const { sent: outgoing, isExchange, isFeeLeg } = classifyTx(tx, address, exchangeAddress)
      if (isExchange || isFeeLeg)
        continue
      const usd = tx.token === 'USDT' ? 1 : trxUsd
      if (usd === undefined)
        continue
      count += 1
      if (outgoing)
        sent += tx.amount * usd
      else received += tx.amount * usd
    }
    return { received, sent, count }
  }, [items, address, exchangeAddress, trxUsd])
}

/**
 * One summary mini card (GLASS-AND-LIFE C, Activity): 64 tall, r20, no glass. The
 * figure rolls with NumberFlow in the app's money format (`formatUsd`: whole dollars
 * without cents, otherwise two), and it follows the Hide-balance switch like every
 * other amount on the screen (M11: motion stays on).
 */
function StatTile({ label, value, sign, tone, testId }: { label: string, value: number, sign: string, tone: 'success' | 'plain', testId: string }) {
  const { i18n } = useTranslation()
  const digits = moneyDigits(value)
  // No "−$0": a direction with nothing in it reads as a plain zero.
  const mark = value > 0 ? sign : ''
  const amount = `${mark}${formatUsd(value, i18n.language)}`
  return (
    <Card className="act-stat" data-testid={testId} data-value={value.toFixed(2)}>
      <Caption level="1" className="act-stat__label">{label}</Caption>
      {/* The label above already names the figure, so the reader hears it once: the amount. */}
      <Text weight="2" className={cn('act-stat__value', tone === 'success' ? '!text-ds-success' : '!text-ds-text')} aria-label={amount}>
        <HiddenAmount>
          <span aria-hidden className="act-stat__sign">{mark}</span>
          <NumberFlow
            value={value}
            locales={i18n.language}
            format={{ style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }}
            respectMotionPreference={false}
          />
        </HiddenAmount>
      </Text>
    </Card>
  )
}

/** Skeletons in the final shape (Walt ref-34): two 64 pt cards with the label and figure bars. */
function ActivitySummarySkeleton() {
  return (
    <div className="act-stats" aria-busy data-testid="activity-summary">
      {[0, 1].map(i => (
        <Card key={i} className="act-stat">
          <span className="walt-shimmer act-stat__ghosts">
            <span className="walt-ghost act-stat__ghost-label" />
            <span className="walt-ghost act-stat__ghost-value" />
          </span>
        </Card>
      ))}
    </div>
  )
}

/**
 * The summary strip under the title (GLASS-AND-LIFE C: "A summary strip under the
 * title: 2 glass-free mini cards (r20, 64 tall)"). Received ("Received in December")
 * reads green, sent reads neutral. No strip of zeros: while the first page loads it
 * is the skeleton, and a month with no transfer hides it.
 */
function ActivitySummary({ items, address, exchangeAddress, loading }: { items: TransactionItem[] | undefined, address: string, exchangeAddress?: string, loading: boolean }) {
  const { t, i18n } = useTranslation()
  const { received, sent, count } = useMonthTotals(items, address, exchangeAddress)
  // "Received in December": the shipped keys take the month name, so the window is named,
  // not implied (ru and uk are translated; Intl already gives them their own lowercase form).
  const month = dateTimeFormat(i18n.language, { month: 'long' }).format(new Date())
  if (loading)
    return <ActivitySummarySkeleton />
  if (!count)
    return null
  return (
    <div className="act-stats" role="group" aria-label={t('activity.summary.label', 'This month')} data-testid="activity-summary">
      <StatTile testId="activity-summary-received" label={t('activity.summary.received', { month, defaultValue: 'Received in {{month}}' })} value={received} sign="+" tone="success" />
      <StatTile testId="activity-summary-sent" label={t('activity.summary.sent', { month, defaultValue: 'Sent in {{month}}' })} value={sent} sign="−" tone="plain" />
    </div>
  )
}

/**
 * Infinite scroll: a sentinel 600 pt before the end of the list asks for the
 * next page. It re-arms after every page (a new observer reports the current
 * state at once), and it stays off after a failed page until Retry: no loop.
 */
function useLoadMoreSentinel({ enabled, onLoad, deps }: { enabled: boolean, onLoad: () => void, deps: unknown[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const load = useRef(onLoad)
  load.current = onLoad
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled)
      return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some(e => e.isIntersecting))
          load.current()
      },
      { root: scroller(), rootMargin: '0px 0px 600px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])
  return ref
}

/**
 * Activity tab (spec 014, WALT-SYSTEM 12). Job: "what happened with my money?"
 * USDT and TRX in one list, newest first: the month summary strip (GLASS-AND-LIFE C),
 * a search, the filters (they scroll
 * with the list, owner 2026-12-04: nothing sticks), day headers, rows that open the detail sheet,
 * and infinite scroll (skeleton rows while a page loads, "That's all" at the end).
 * `?token=USDT` (from the asset page) narrows the list to one asset.
 */
export function ActivityPage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const dayLabel = useDayLabel()
  const resolve = useContactResolver()
  const tokenParam = new URLSearchParams(useSearch()).get('token')
  const [token, setToken] = useState<AVAILABLE_TOKENS | null>(tokenParam === 'USDT' || tokenParam === 'TRX' ? AVAILABLE_TOKENS[tokenParam] : null)
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<TransactionItem | null>(null)
  const exchangeAddress = useExchangeAddress()
  // `useWallet()` is typed `Wallet` but returns `addresses[activeIndex]`, which is undefined
  // while the store hydrates from storage. Reading `.address` in that window threw
  // "Cannot read properties of undefined (reading 'address')" and took the whole page down.
  const walletAddress = wallet?.address
  const activity = useActivity(walletAddress)
  const q = query.trim()
  const items = useMemo(
    () => activity.items?.filter(tx =>
      matches(filter, tx, walletAddress, exchangeAddress)
      && (!token || tx.token === token)
      && matchesQuery(q, tx, walletAddress, resolve)),
    [filter, activity.items, walletAddress, exchangeAddress, token, q, resolve],
  )
  const groups = useMemo(() => groupByDay(items ?? []), [items])

  // Auto-load only while the list shows rows: a filter or search with no match asks first,
  // so one typed letter never downloads the whole history.
  const canLoad = !!activity.hasNextPage && !activity.isFetchingNextPage && !activity.isFetchNextPageError && !activity.isLoading && groups.length > 0
  const sentinel = useLoadMoreSentinel({ enabled: canLoad, onLoad: activity.fetchNextPage, deps: [activity.items?.length, filter, token, q] })

  // Four segments, like Walt; batch transfers open from the Sent filter.
  const filters: { value: ActivityFilter, label: string }[] = [
    { value: 'all', label: t('activity.filter.all', 'All') },
    { value: 'sent', label: t('activity.filter.sent', 'Sent') },
    { value: 'received', label: t('activity.filter.received', 'Received') },
    { value: 'exchange', label: t('activity.filter.exchange', 'Exchange') },
  ]
  // Sent requests read as a section of Activity, not a filter result: only on All/Sent, with no
  // token chip and no search query (there they would just be noise above the filtered list).
  const sentRequests = !token && !q && (filter === 'all' || filter === 'sent') && (
    <SentRequestsSection walletAddress={walletAddress} />
  )
  // Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007).
  const batchLink = filter === 'sent' && !isExternalWallet(wallet) && (
    <InsetSection>
      <NavCell before={<SettingsIcon color="indigo"><Layers /></SettingsIcon>} onClick={() => navigateForward(ROUTES.BATCH)}>
        {t('activity.batch.title', 'Batch transfers')}
      </NavCell>
    </InsetSection>
  )

  // The end of the list: a page loading (skeleton rows in the final shape), a failed
  // page (inline Retry), or the end ("That's all").
  let tail: ReactNode = null
  if (activity.isFetchingNextPage) {
    tail = (
      <InsetSection>
        <div aria-busy data-testid="activity-loading-more"><HistorySkeleton rows={3} /></div>
      </InsetSection>
    )
  }
  else if (activity.isFetchNextPageError || (activity.isPartialError && !activity.isLoading && !!activity.items?.length)) {
    tail = (
      <InsetSection>
        <Cell
          data-testid="activity-load-error"
          multiline
          subtitle={t('activity.loadMoreErrorText', 'Your funds are safe. Check your connection.')}
          after={<Button mode="bezeled" size="s" className="!rounded-pill" onClick={() => (activity.isFetchNextPageError ? activity.fetchNextPage() : activity.refetch())}>{t('shared.error.retry', 'Try again')}</Button>}
        >
          {t('activity.loadMoreError', 'Couldn\'t load more')}
        </Cell>
      </InsetSection>
    )
  }
  else if (!activity.isLoading && !activity.hasNextPage && groups.length > 0) {
    tail = (
      <div className="flex flex-col items-center gap-1 pb-2 pt-1 text-center" data-testid="activity-end">
        <Sticker name={STICKER_FOR.activityEnd} size={40} loop="once" />
        <Subheadline level="1" className="text-ds-text-secondary">{t('activity.end', 'That\'s all. Every transfer since your first one.')}</Subheadline>
      </div>
    )
  }

  let body: ReactNode
  if (activity.isLoading) {
    body = <ActivitySkeleton />
  }
  else if (activity.isError && !activity.items?.length) {
    body = (
      <ErrorPlaceholder
        title={t('wallet.history.errorTitle', 'History is unavailable')}
        description={t('activity.errorText', 'Your funds are safe. Check your connection and try again.')}
        onRetry={activity.refetch}
      />
    )
  }
  else if (!activity.items?.length) {
    body = (
      <InsetSection>
        <HistoryEmpty
          text={t('activity.emptyText', 'Your sends and deposits will show up here.')}
          action={<Button mode="filled" size="l" stretched className="ds-cta-pill" onClick={() => navigateForward(receivePath('home'))}>{t('home.empty.button', 'Receive USDT')}</Button>}
        />
      </InsetSection>
    )
  }
  else if (!groups.length) {
    body = (
      <InsetSection>
        <HistoryEmpty
          title={q ? t('activity.searchEmptyTitle', 'No matches') : t('activity.filteredEmptyTitle', 'Nothing here yet')}
          text={activity.hasNextPage ? t('activity.filteredEmptyMore', 'No matches in recent activity. Load older transactions to look further.') : q ? t('activity.searchEmptyText', 'Try a name, an address, an amount or a hash.') : t('activity.filteredEmptyText', 'No transactions of this kind yet.')}
          action={activity.hasNextPage
            ? <Button mode="bezeled" size="l" stretched className="ds-cta-pill" loading={activity.isFetchingNextPage} onClick={() => activity.fetchNextPage()}>{t('activity.showMore', 'Show older')}</Button>
            : (
                <Button
                  mode="plain"
                  size="l"
                  stretched
                  onClick={() => {
                    setFilter('all')
                    setToken(null)
                    setQuery('')
                  }}
                >
                  {t('activity.showAll', 'Show all')}
                </Button>
              )}
        />
      </InsetSection>
    )
  }
  else {
    body = (
      <HistoryStagger>
        <div className="walt-day-groups flex flex-col" data-testid="activity-list">
          {groups.map(g => (
            <DaySection key={g.key} title={dayLabel(g.key)}>
              {g.items.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} live timeOnly tx={tx} address={walletAddress} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
            </DaySection>
          ))}
        </div>
      </HistoryStagger>
    )
  }

  const hasList = !activity.isLoading && !!activity.items?.length
  const title = t('activity.title', 'Activity')

  return (
    <div className="flex w-full flex-col [&_section]:!m-0">
      <div className="flex items-center justify-between pt-2">
        <LargeTitle weight="1" Component="h1" className="text-ds-text">{title}</LargeTitle>
        {hasList && (
          <IconButton
            mode="plain"
            size="s"
            aria-label={t('activity.search', 'Search')}
            aria-expanded={searchOpen}
            className="group !size-11 !rounded-full !p-0"
            onClick={() => {
              hapticImpact('light')
              setSearchOpen(o => !o)
              setQuery('')
            }}
          >
            <span className="glass--thin flex size-9 items-center justify-center rounded-full text-ds-text transition-transform group-active:scale-90">
              {searchOpen ? <X className="size-[18px]" aria-hidden /> : <Search className="size-[18px]" aria-hidden />}
            </span>
          </IconButton>
        )}
      </div>

      {/* GLASS-AND-LIFE C: the month summary between the title and the filters. It counts
          every loaded transfer, not the filtered view: it is the month, not the filter. */}
      <ActivitySummary items={activity.items} address={walletAddress} exchangeAddress={exchangeAddress} loading={activity.isLoading} />

      {/* The filters scroll with the list (owner 2026-12-04: no sticky bar, no collapsing title). */}
      <div className="act-bar" data-testid="activity-bar">
        <AnimatePresence initial={false}>
          {searchOpen && (
            <m.div
              key="search"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={SPRING.layout}
              className="overflow-hidden"
            >
              <SearchField
                autoFocus
                data-testid="activity-search"
                aria-label={t('activity.search', 'Search')}
                placeholder={t('activity.searchPlaceholder', 'Name, address, amount')}
                value={query}
                onValueChange={setQuery}
                className="mb-2.5"
              />
            </m.div>
          )}
        </AnimatePresence>
        <SegmentedControl aria-label={t('activity.filter.label', 'Filter')} className="walt-segmented !flex-none">
          {filters.map(f => (
            <SegmentedControl.Item
              key={f.value}
              selected={filter === f.value}
              aria-pressed={filter === f.value}
              onClick={() => {
                if (f.value !== filter)
                  hapticSelection()
                setFilter(f.value)
              }}
            >
              {f.label}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
        {token && (
          <div className="flex pt-2">
            <Chip
              Component="button"
              type="button"
              mode="elevated"
              className="!rounded-pill"
              data-testid="activity-token-chip"
              after={<X className="size-4 text-ds-text-secondary" aria-hidden />}
              onClick={() => {
                hapticSelection()
                setToken(null)
              }}
            >
              {t('activity.onlyToken', { defaultValue: 'Only {{token}}', token })}
            </Chip>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {sentRequests}
        {batchLink}
        {body}
        {tail}
        <div ref={sentinel} aria-hidden className="h-px" data-testid="activity-sentinel" />
      </div>
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={walletAddress} exchangeAddress={exchangeAddress} />
    </div>
  )
}
