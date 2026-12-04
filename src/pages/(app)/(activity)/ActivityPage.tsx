import type { TransactionItem } from '@/entities/transaction'
import type { ActivityFilter } from '@/widgets/wallet-home/model'
import type { ReactNode } from 'react'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { TabBar } from '@/widgets/tab-bar'
import { classifyTx, HistoryEmpty, HistoryRow, HistorySkeleton, HistoryStagger, TxDetailSheet } from '@/widgets/wallet-home'
import { useActivity, useExchangeAddress } from '@/widgets/wallet-home/model'
import { Button, ButtonCell, LargeTitle, Section, SegmentedControl, Spinner } from '@telegram-apps/telegram-ui'
import { Layers } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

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

/** Walt ref-34: the real section header, shimmer only on the rows. */
function ActivitySkeleton() {
  const { t } = useTranslation()
  return (
    <div aria-busy>
      <InsetSection header={t('wallet.history.title', 'Transaction history')}>
        <HistorySkeleton rows={5} />
      </InsetSection>
    </div>
  )
}

/** Walt ref-35: the empty state sits in one inset card, the same width as the list cards. */
function EmptyCard({ children }: { children: ReactNode }) {
  return <InsetSection>{children}</InsetSection>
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
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [open, setOpen] = useState<TransactionItem | null>(null)
  const exchangeAddress = useExchangeAddress()
  const activity = useActivity(wallet.address)
  const items = useMemo(
    () => activity.items?.filter(tx => matches(filter, tx, wallet.address, exchangeAddress)),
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
      <EmptyCard>
        <HistoryEmpty
          text={t('activity.emptyText', 'Your sends and deposits will show up here.')}
          action={<Button mode="bezeled" size="l" stretched onClick={() => navigateForward(receivePath('home'))}>{t('home.empty.button', 'Receive USDT')}</Button>}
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
            action={<Button mode="plain" size="l" stretched onClick={() => setFilter('all')}>{t('activity.showAll', 'Show all')}</Button>}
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
          <div className="walt-day-groups flex flex-col">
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
      {batchLink}
      <div className="flex flex-col gap-4">{body}</div>
      <TxDetailSheet tx={open} onClose={() => setOpen(null)} walletAddress={wallet.address} exchangeAddress={exchangeAddress} />
      <TabBar />
    </div>
  )
}
