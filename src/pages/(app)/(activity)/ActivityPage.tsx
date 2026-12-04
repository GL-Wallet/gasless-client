import type { TransactionItem } from '@/entities/transaction'
import type { ActivityFilter } from '@/widgets/wallet-home/model'
import { isSentByWallet } from '@/entities/transaction'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { batch } from '@/shared/api/batch'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { navigateForward } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'
import { TabBar } from '@/widgets/tab-bar'
import { HistorySheet } from '@/widgets/wallet-home'
import { useActivity, useExchangeAddress } from '@/widgets/wallet-home/model'
import { Button, ButtonCell, Cell, Navigation, Placeholder, Section, Spinner } from '@telegram-apps/telegram-ui'
import { Layers } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

type Filter = ActivityFilter | 'batch'
const FILTERS: Filter[] = ['all', 'sent', 'received', 'exchange', 'batch']

function matches(filter: ActivityFilter, tx: TransactionItem, address: string, exchangeAddress?: string) {
  const sent = isSentByWallet(tx.from, address)
  const isExchange = !!exchangeAddress && (sent ? tx.to : tx.from) === exchangeAddress
  switch (filter) {
    case 'all': return true
    case 'exchange': return isExchange
    case 'sent': return sent && !isExchange
    case 'received': return !sent && !isExchange
  }
}

function FilterChips({ value, onChange, withBatch = true }: { value: Filter, onChange: (f: Filter) => void, withBatch?: boolean }) {
  const { t } = useTranslation()
  const labels: Record<Filter, string> = {
    all: t('activity.filter.all', 'All'),
    sent: t('activity.filter.sent', 'Sent'),
    received: t('activity.filter.received', 'Received'),
    exchange: t('activity.filter.exchange', 'Exchange'),
    batch: t('activity.filter.batch', 'Batch'),
  }
  return (
    <div role="tablist" aria-label={t('activity.filter.label', 'Filter')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {FILTERS.filter(f => withBatch || f !== 'batch').map(f => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={value === f}
          onClick={() => {
            if (f !== value)
              hapticSelection()
            onChange(f)
          }}
          className={cn(
            'min-h-11 shrink-0 rounded-full px-4 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ds-accent',
            value === f ? 'bg-ds-accent text-ds-on-accent' : 'bg-ds-surface text-ds-text',
          )}
        >
          {labels[f]}
        </button>
      ))}
    </div>
  )
}

function BatchActivity() {
  const { t } = useTranslation()
  const { data, isLoading, isError, refetch } = batch.getBatches.useQuery({ refetchInterval: 30_000 })
  const statusClass: Record<string, string> = {
    SUCCESS: 'text-ds-success',
    FAILED: 'text-ds-danger',
    PARTIALLY_COMPLETED: 'text-ds-warning',
  }
  const statusKey: Record<string, string> = {
    IDLE: 'idle',
    PENDING: 'pending',
    PARTIALLY_COMPLETED: 'partially',
    SUCCESS: 'success',
    FAILED: 'failed',
  }

  let body
  if (isLoading) {
    body = Array.from({ length: 3 }, (_, i) => (
      <Cell key={i} before={<Skeleton className="size-10 rounded-full" />} subtitle={<Skeleton className="mt-1 h-4 w-24" />}>
        <Skeleton className="h-5 w-32" />
      </Cell>
    ))
  }
  else if (isError && !data) {
    body = (
      <Placeholder
        header={t('batch.stepError.listTitle')}
        action={<Button mode="bezeled" size="m" className="min-h-11" onClick={() => refetch()}>{t('shared.error.retry', 'Try again')}</Button>}
      />
    )
  }
  else if (!data?.length) {
    body = (
      <Placeholder
        header={t('activity.batch.emptyTitle', 'No batch transfers yet')}
        description={<span className="text-ds-text-secondary">{t('activity.batch.emptyText', 'Pay many addresses in one go.')}</span>}
        action={<Button mode="bezeled" size="m" className="min-h-11" onClick={() => navigateForward(ROUTES.PREPARE_BATCH)}>{t('activity.batch.new', 'New batch transfer')}</Button>}
      />
    )
  }
  else {
    body = data.map(b => (
      <Cell
        key={b.id}
        Component="button"
        type="button"
        className="w-full text-left"
        before={(
          <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link">
            <Layers className="size-5" />
          </span>
        )}
        subtitle={<span className={statusClass[b.status] ?? 'text-ds-text-secondary'}>{t(`batch.list.item.status.${statusKey[b.status] ?? 'idle'}`)}</span>}
        after={<Navigation />}
        onClick={() => navigateForward(`${ROUTES.BATCH}/${b.id}`)}
      >
        {t('activity.batch.row', { defaultValue: 'Batch · {{count}} transfers', count: b.txs.length })}
      </Cell>
    ))
  }

  return (
    <div className="-mx-4 min-h-40 flex-1 rounded-t-[20px] bg-tg-section pt-1">
      <Section className="[&>div]:!bg-transparent [&>div]:!shadow-none">
        {body}
      </Section>
      {!!data?.length && (
        <ButtonCell className="justify-center" onClick={() => navigateForward(ROUTES.PREPARE_BATCH)}>
          {t('activity.batch.new', 'New batch transfer')}
        </ButtonCell>
      )}
    </div>
  )
}

/**
 * Activity tab. Job: "what happened with my money?" One list for USDT and TRX,
 * newest first, filters (all, sent, received, exchange, batch), every row opens
 * the transaction details. Asset pages keep their per-token history.
 */
export function ActivityPage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const [filter, setFilter] = useState<Filter>('all')
  const exchangeAddress = useExchangeAddress()
  const activity = useActivity(wallet.address)
  const items = filter === 'batch'
    ? undefined
    : activity.items?.filter(tx => matches(filter, tx, wallet.address, exchangeAddress))

  return (
    <div className="flex min-h-full w-full flex-col gap-4">
      <h1 className="pt-2 text-title2 font-bold text-ds-text">{t('activity.title', 'Activity')}</h1>
      {/* Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007). */}
      <FilterChips value={filter} onChange={setFilter} withBatch={!isExternalWallet(wallet)} />
      {filter === 'batch' && !isExternalWallet(wallet)
        ? <BatchActivity />
        : (
            <HistorySheet
              walletAddress={wallet.address}
              token={AVAILABLE_TOKENS.USDT}
              title={null}
              items={items}
              isLoading={activity.isLoading}
              isError={activity.isError}
              onRetry={activity.refetch}
              exchangeAddress={exchangeAddress}
              groupByDay
              emptyText={filter === 'all'
                ? t('activity.emptyText', 'Your sends and deposits will show up here.')
                : t('activity.emptyFiltered', 'Nothing here yet. Older transactions load with "Show more".')}
              emptyAction={filter === 'all'
                ? <Button mode="bezeled" size="m" className="min-h-11" onClick={() => navigateForward(receivePath('home'))}>{t('home.empty.button', 'Receive USDT')}</Button>
                : undefined}
              footer={activity.hasNextPage
                ? (
                    <ButtonCell className="justify-center" disabled={activity.isFetchingNextPage} onClick={activity.fetchNextPage}>
                      {activity.isFetchingNextPage ? <Spinner size="s" /> : t('wallet.history.showMore', 'Show more')}
                    </ButtonCell>
                  )
                : null}
            />
          )}
      <TabBar />
    </div>
  )
}
