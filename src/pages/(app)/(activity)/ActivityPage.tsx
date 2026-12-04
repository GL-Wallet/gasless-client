import type { TransactionItem } from '@/entities/transaction'
import type { ContactResolver } from '@/shared/lib/contacts'
import type { ActivityFilter } from '@/widgets/wallet-home/model'
import type { ReactNode } from 'react'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useContactResolver } from '@/shared/lib/contacts'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { TabBar } from '@/widgets/tab-bar'
import { classifyTx, HistoryEmpty, HistoryRow, HistorySkeleton, HistoryStagger, TxDetailSheet } from '@/widgets/wallet-home'
import { useActivity, useExchangeAddress, useUsdPrices } from '@/widgets/wallet-home/model'
import NumberFlow from '@number-flow/react'
import { Button, Caption, Cell, Chip, IconButton, Input, LargeTitle, SegmentedControl, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { Layers, Search, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'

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
    const label = d.toLocaleDateString(i18n.language, {
      weekday: diff < 7 ? 'long' : undefined,
      month: 'long',
      day: 'numeric',
      ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
    })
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
 * One day: the header outside the card, sticky under the filter bar (each header
 * pushes the previous one up, because it sticks inside its own section). One inset
 * card of rows (WALT-SYSTEM 12). Dividers start at the text column.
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

/**
 * GLASS-AND-LIFE C: "Received in December +$1,550" (green) and "Sent −$255",
 * rolling with NumberFlow. Exchanges are left out (money changing form, not
 * coming or going). Counted over the loaded rows: while older rows of this month
 * are still unloaded, the totals carry a "+".
 */
function MonthSummary({ items, address, exchangeAddress, partial }: { items: TransactionItem[], address: string, exchangeAddress?: string, partial: boolean }) {
  const { t, i18n } = useTranslation()
  const prices = useUsdPrices()
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  let inUsd = 0
  let outUsd = 0
  let known = true
  for (const tx of items) {
    if (tx.timestamp < monthStart)
      continue
    const { sent, isExchange } = classifyTx(tx, address, exchangeAddress)
    if (isExchange)
      continue
    const price = prices[tx.token as AVAILABLE_TOKENS]
    if (price === undefined) {
      known = false
      continue
    }
    if (sent)
      outUsd += tx.amount * price
    else inUsd += tx.amount * price
  }
  const month = now.toLocaleDateString(i18n.language, { month: 'long' })
  const tile = (label: string, value: number, sign: '+' | '−', tone: string, testId: string) => (
    <div className="flex h-16 flex-1 flex-col justify-center rounded-card bg-tg-section px-4" data-testid={testId}>
      <Caption level="1" className="truncate text-ds-text-secondary">{label}</Caption>
      <Text weight="2" className={cn('tabular', tone)}>
        <HiddenAmount>
          {/* A missing price is never shown as $0. */}
          {!known
            ? '—'
            : (
                <NumberFlow
                  value={value}
                  locales={i18n.language}
                  prefix={`${sign}$`}
                  suffix={partial ? '+' : undefined}
                  format={{ maximumFractionDigits: value >= 1000 ? 0 : 2, minimumFractionDigits: 0 }}
                />
              )}
        </HiddenAmount>
      </Text>
    </div>
  )
  return (
    <div className="flex gap-2">
      {tile(t('activity.summary.received', { defaultValue: 'Received in {{month}}', month }), inUsd, '+', 'text-ds-success', 'month-in')}
      {tile(t('activity.summary.sent', { defaultValue: 'Sent in {{month}}', month }), outUsd, '−', 'text-ds-text', 'month-out')}
    </div>
  )
}

/**
 * The filter bar sticks to the top of the scroller with a glass strip behind it;
 * once stuck, the large "Activity" title collapses into it (a 17 pt title in the
 * strip's top band, which costs no layout: the band overlaps the gap above).
 * Its height feeds --act-bar-h, so the sticky day headers sit right under it.
 */
function useStickyBar() {
  const ref = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    const root = scroller()
    if (!el || !root)
      return
    let frame = 0
    const check = () => {
      frame = 0
      const top = Number.parseFloat(getComputedStyle(el).top) || 0
      setStuck(el.getBoundingClientRect().top - root.getBoundingClientRect().top <= top + 0.5 && root.scrollTop > 0)
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(check)
    }
    const size = new ResizeObserver(() => document.documentElement.style.setProperty('--act-bar-h', `${el.offsetHeight}px`))
    size.observe(el)
    check()
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      root.removeEventListener('scroll', onScroll)
      size.disconnect()
      cancelAnimationFrame(frame)
      document.documentElement.style.removeProperty('--act-bar-h')
    }
  }, [])
  return { ref, stuck }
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
 * USDT and TRX in one list, newest first: the month's in/out summary, a search,
 * the sticky filter bar, sticky day headers, rows that open the detail sheet,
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
  const activity = useActivity(wallet.address)
  const q = query.trim()
  const items = useMemo(
    () => activity.items?.filter(tx =>
      matches(filter, tx, wallet.address, exchangeAddress)
      && (!token || tx.token === token)
      && matchesQuery(q, tx, wallet.address, resolve)),
    [filter, activity.items, wallet.address, exchangeAddress, token, q, resolve],
  )
  const groups = useMemo(() => groupByDay(items ?? []), [items])
  const bar = useStickyBar()

  // Auto-load only while the list shows rows: a filter or search with no match asks first,
  // so one typed letter never downloads the whole history.
  const canLoad = !!activity.hasNextPage && !activity.isFetchingNextPage && !activity.isFetchNextPageError && !activity.isLoading && groups.length > 0
  const sentinel = useLoadMoreSentinel({ enabled: canLoad, onLoad: activity.fetchNextPage, deps: [activity.items?.length, filter, token, q] })

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
  const oldest = activity.items?.at(-1)?.timestamp
  const partialMonth = !!activity.hasNextPage && (oldest === undefined || oldest >= monthStart)

  // Four segments, like Walt; batch transfers open from the Sent filter.
  const filters: { value: ActivityFilter, label: string }[] = [
    { value: 'all', label: t('activity.filter.all', 'All') },
    { value: 'sent', label: t('activity.filter.sent', 'Sent') },
    { value: 'received', label: t('activity.filter.received', 'Received') },
    { value: 'exchange', label: t('activity.filter.exchange', 'Exchange') },
  ]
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
              {g.items.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} live timeOnly tx={tx} address={wallet.address} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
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
            className="group !size-9 !rounded-full !p-0"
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

      {hasList && (
        <m.div className="pt-3" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          <MonthSummary items={activity.items!} address={wallet.address} exchangeAddress={exchangeAddress} partial={partialMonth} />
        </m.div>
      )}

      {/* The sticky filter bar (owner: "stick the categories when I scroll the list"). */}
      <div ref={bar.ref} className={cn('act-bar', bar.stuck && 'act-bar--stuck')} data-stuck={bar.stuck || undefined} data-testid="activity-bar">
        <Text weight="2" aria-hidden className="act-bar__title">{title}</Text>
        <AnimatePresence initial={false}>
          {searchOpen && (
            <m.div
              key="search"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <Input
                autoFocus
                type="search"
                enterKeyHint="search"
                data-testid="activity-search"
                aria-label={t('activity.search', 'Search')}
                placeholder={t('activity.searchPlaceholder', 'Name, address, amount')}
                value={query}
                onChange={e => setQuery(e.target.value)}
                before={<Search className="size-[18px] text-ds-text-secondary" aria-hidden />}
                className="act-search"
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
        {batchLink}
        {body}
        {tail}
        <div ref={sentinel} aria-hidden className="h-px" data-testid="activity-sentinel" />
      </div>
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={wallet.address} exchangeAddress={exchangeAddress} />
      <TabBar />
    </div>
  )
}
