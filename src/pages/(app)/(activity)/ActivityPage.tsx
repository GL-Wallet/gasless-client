import type { TransactionItem } from '@/entities/transaction'
import type { ActivityFilter } from '@/widgets/wallet-home/model'
import type { ReactNode } from 'react'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { BatchRow, BatchRowSkeleton } from '@/features/Batch'
import { batch } from '@/shared/api/batch'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection } from '@/shared/ui/walt'
import { TabBar } from '@/widgets/tab-bar'
import { classifyTx, HistoryEmpty, HistoryRow, HistorySkeleton, HistoryStagger, TxDetailSheet } from '@/widgets/wallet-home'
import { useActivity, useExchangeAddress } from '@/widgets/wallet-home/model'
import { Button, ButtonCell, LargeTitle, Placeholder, Section, SegmentedControl, Skeleton, Spinner } from '@telegram-apps/telegram-ui'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Filter = ActivityFilter | 'batch'

function matches(filter: ActivityFilter, tx: TransactionItem, address: string, exchangeAddress?: string) {
  const { sent, isExchange } = classifyTx(tx, address, exchangeAddress)
  switch (filter) {
    case 'all': return true
    case 'exchange': return isExchange
    case 'sent': return sent && !isExchange
    case 'received': return !sent && !isExchange
  }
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

/** One day: the header outside, one inset card of rows (WALT-SYSTEM 12). Dividers start at the text column. */
function DaySection({ title, children }: { title: ReactNode, children: ReactNode }) {
  return (
    <InsetSection header={title} className="[&_hr]:ml-[72px]">
      {children}
    </InsetSection>
  )
}

function ActivitySkeleton() {
  return (
    <div aria-busy className="flex flex-col">
      <Skeleton visible className="mb-1.5 ml-4 h-4 w-20 overflow-hidden rounded-md" />
      <div className="overflow-hidden rounded-xl bg-tg-section">
        <HistorySkeleton rows={6} />
      </div>
    </div>
  )
}

/** Walt ref-35: the empty state sits in one tall inset card. */
function EmptyCard({ children }: { children: ReactNode }) {
  return <div className="flex min-h-[320px] flex-col justify-center rounded-xl bg-tg-section">{children}</div>
}

function BatchActivity() {
  const { t } = useTranslation()
  const { data, isLoading, isError, error, refetch } = batch.getBatches.useQuery({ refetchInterval: 30_000 })
  const open = (id: string) => navigateForward(`${ROUTES.BATCH}/${id}`)
  const newBatch = () => navigateForward(ROUTES.PREPARE_BATCH)

  if (isLoading) {
    return <Section>{[0, 1, 2].map(i => <BatchRowSkeleton key={i} />)}</Section>
  }
  if (isError && !data) {
    return (
      <ErrorPlaceholder
        title={t('batch.stepError.listTitle', 'Couldn\'t load your batch transfers')}
        description={t('activity.errorText', 'Your funds are safe. Check your connection and try again.')}
        error={getErrorInfo(error)}
        onRetry={() => refetch()}
      />
    )
  }
  if (!data?.length) {
    return (
      <EmptyCard>
        <Placeholder
          header={t('activity.batch.emptyTitle', 'No batch transfers yet')}
          description={<span className="text-ds-text-secondary">{t('activity.batch.emptyText', 'Pay many addresses in one go.')}</span>}
          action={<Button mode="bezeled" size="m" className="!min-h-11" onClick={newBatch}>{t('activity.batch.new', 'New batch transfer')}</Button>}
        >
          <Sticker name={STICKER_FOR.payrollIntro} size={64} />
        </Placeholder>
      </EmptyCard>
    )
  }
  return (
    <Section>
      {[
        ...data.map(b => <BatchRow key={b.id} batch={b} onOpen={open} />),
        <ButtonCell key="new" className="justify-center" onClick={newBatch}>{t('activity.batch.new', 'New batch transfer')}</ButtonCell>,
      ]}
    </Section>
  )
}

/**
 * Activity tab (spec 014). Job: "what happened with my money?" USDT and TRX in
 * one list, newest first, grouped by day, with filters. Every row opens the
 * transaction details (status, addresses, Tronscan). "Show more" pages both
 * streams (useActivity). The Batch filter lists batch transfers.
 */
export function ActivityPage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const dayLabel = useDayLabel()
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<TransactionItem | null>(null)
  const exchangeAddress = useExchangeAddress()
  const activity = useActivity(wallet.address)
  const items = useMemo(
    () => filter === 'batch' ? undefined : activity.items?.filter(tx => matches(filter, tx, wallet.address, exchangeAddress)),
    [filter, activity.items, wallet.address, exchangeAddress],
  )
  const groups = useMemo(() => groupByDay(items ?? []), [items])

  const showMore = activity.hasNextPage && (
    <Section>
      <ButtonCell className="justify-center" disabled={activity.isFetchingNextPage} onClick={activity.fetchNextPage}>
        {activity.isFetchingNextPage ? <Spinner size="s" /> : t('activity.showMore', 'Show older')}
      </ButtonCell>
    </Section>
  )

  const filters: { value: Filter, label: string }[] = [
    { value: 'all', label: t('activity.filter.all', 'All') },
    { value: 'sent', label: t('activity.filter.sent', 'Sent') },
    { value: 'received', label: t('activity.filter.received', 'Received') },
    { value: 'exchange', label: t('activity.filter.exchange', 'Exchange') },
    // Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007).
    ...(isExternalWallet(wallet) ? [] : [{ value: 'batch' as const, label: t('activity.filter.batch', 'Batch') }]),
  ]

  let body: ReactNode
  if (filter === 'batch' && !isExternalWallet(wallet)) {
    body = <BatchActivity />
  }
  else if (activity.isLoading) {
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
      <EmptyCard>
        <HistoryEmpty
          text={t('activity.emptyText', 'Your sends and deposits will show up here.')}
          action={<Button mode="filled" size="m" className="!min-h-11" onClick={() => navigateForward(receivePath('home'))}>{t('home.empty.button', 'Receive USDT')}</Button>}
        />
      </EmptyCard>
    )
  }
  else if (!groups.length) {
    body = (
      <>
        <EmptyCard>
          <HistoryEmpty
            title={t('activity.filteredEmptyTitle', 'Nothing here yet')}
            text={activity.hasNextPage ? t('activity.filteredEmptyMore', 'No matches in recent activity. Load older transactions to look further.') : t('activity.filteredEmptyText', 'No transactions of this kind yet.')}
          />
        </EmptyCard>
        {showMore}
      </>
    )
  }
  else {
    body = (
      <>
        <HistoryStagger>
          <div className="flex flex-col gap-5">
            {groups.map(g => (
              <DaySection key={g.key} title={dayLabel(g.key)}>
                {g.items.map(tx => <HistoryRow key={`${tx.txid}:${tx.from}:${tx.to}:${tx.amount}`} timeOnly tx={tx} address={wallet.address} exchangeAddress={exchangeAddress} onOpen={setOpen} />)}
              </DaySection>
            ))}
          </div>
        </HistoryStagger>
        {showMore}
      </>
    )
  }

  return (
    <div className="flex w-full flex-col gap-4 [&_section]:!m-0">
      <LargeTitle weight="1" Component="h1" className="pt-2 text-ds-text">{t('activity.title', 'Activity')}</LargeTitle>
      <SegmentedControl aria-label={t('activity.filter.label', 'Filter')} className="!h-auto !flex-none [&_button]:!min-h-9 [&_button]:!px-1">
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
      <div className="flex flex-col gap-5">{body}</div>
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={wallet.address} exchangeAddress={exchangeAddress} />
      <TabBar />
    </div>
  )
}
