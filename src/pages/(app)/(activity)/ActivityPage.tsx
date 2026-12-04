import type { TransactionItem } from '@/entities/transaction'
import type { ContactIdentity } from '@/shared/lib/contacts'
import type { ActivityFilter } from '@/widgets/wallet-home/model'
import type { ReactNode } from 'react'
import { isSentByWallet } from '@/entities/transaction'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { BatchRow, BatchRowSkeleton } from '@/features/Batch'
import { batch } from '@/shared/api/batch'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { shortAddress, useContactResolver } from '@/shared/lib/contacts'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { FilterChips } from '@/shared/ui/filter-chips'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ModalHeader } from '@/shared/ui/modal-header'
import { TabBar } from '@/widgets/tab-bar'
import { AddressAvatar } from '@/widgets/wallet-home'
import { useActivity, useExchangeAddress } from '@/widgets/wallet-home/model'
import { Avatar, Button, ButtonCell, Cell, LargeTitle, Modal, Placeholder, Section, Skeleton, Spinner, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { ArrowLeftRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TransactionDetail } from './TransactionDetail'

type Filter = ActivityFilter | 'batch'

function classify(tx: TransactionItem, address: string, exchangeAddress?: string) {
  const sent = isSentByWallet(tx.from, address)
  const counterparty = sent ? tx.to : tx.from
  const isExchange = !!exchangeAddress && counterparty === exchangeAddress
  return { sent, counterparty, isExchange }
}

function matches(filter: ActivityFilter, tx: TransactionItem, address: string, exchangeAddress?: string) {
  const { sent, isExchange } = classify(tx, address, exchangeAddress)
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

function RowAvatar({ address, contact, isExchange }: { address: string, contact?: ContactIdentity, isExchange: boolean }) {
  if (isExchange) {
    return (
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ds-tile-teal text-white">
        <ArrowLeftRight className="size-5" />
      </span>
    )
  }
  if (contact?.avatarUrl)
    return <Avatar size={40} src={contact.avatarUrl} alt="" />
  return <AddressAvatar address={address} />
}

/**
 * One activity row (dribbble reference, frame 11.5 s): avatar or identicon,
 * the contact name when the address book knows the address (then "Sent to:
 * TXYZ…AeBf" under it), otherwise the short address and the kind. Signed
 * amount and time on the right. The day is the section header.
 */
function ActivityRow({ tx, address, exchangeAddress, onOpen }: { tx: TransactionItem, address: string, exchangeAddress?: string, onOpen: (tx: TransactionItem) => void }) {
  const { t, i18n } = useTranslation()
  const resolve = useContactResolver()
  const { sent, counterparty, isExchange } = classify(tx, address, exchangeAddress)
  const contact = isExchange ? undefined : resolve(counterparty)
  const short = shortAddress(counterparty)
  const amount = `${sent ? '−' : '+'}${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(tx.amount)} ${tx.token}`
  const time = new Date(tx.timestamp).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' })
  const kind = isExchange
    ? t('wallet.history.exchange', 'Exchange')
    : sent ? t('wallet.history.sent', 'Sent') : t('wallet.history.received', 'Received')

  const title = isExchange
    ? t('wallet.history.exchange', 'Exchange')
    : contact?.name ?? short
  const subtitle = isExchange
    ? t('wallet.history.exchangeService', 'Gasless exchange')
    : contact
      ? (sent ? t('activity.row.sentTo', { defaultValue: 'Sent to: {{address}}', address: short }) : t('activity.row.from', { defaultValue: 'From: {{address}}', address: short }))
      : kind

  return (
    <Cell
      Component="button"
      type="button"
      className="w-full text-left"
      aria-label={`${kind} ${amount}, ${contact ? `${contact.name}, ` : ''}${short}, ${time}`}
      before={<RowAvatar address={counterparty} contact={contact} isExchange={isExchange} />}
      subtitle={<span className="tabular text-ds-text-secondary">{subtitle}</span>}
      after={(
        <span className="flex flex-col items-end">
          <Text className={cn('tabular whitespace-nowrap text-ds-text', !sent && 'text-ds-success')}><HiddenAmount>{amount}</HiddenAmount></Text>
          <Subheadline level="1" className="tabular text-ds-text-secondary">{time}</Subheadline>
        </span>
      )}
      onClick={() => {
        hapticImpact('light')
        onOpen(tx)
      }}
    >
      <span className={cn('block truncate', !contact && !isExchange && 'tabular')}>{title}</span>
    </Cell>
  )
}

function DaySection({ title, children }: { title: ReactNode, children: ReactNode }) {
  return (
    <Section header={<Section.Header className="[&_*]:!normal-case">{title}</Section.Header>}>
      {children}
    </Section>
  )
}

function ActivitySkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-2">
      <Skeleton visible className="overflow-hidden rounded-md ml-4 mt-1 h-4 w-20" />
      <div className="overflow-hidden rounded-xl bg-tg-section">
        {Array.from({ length: 5 }, (_, i) => (
          <Cell
            key={i}
            before={<Skeleton visible className="overflow-hidden size-10 rounded-full" />}
            subtitle={<Skeleton visible className="overflow-hidden rounded-md mt-1 h-4 w-20" />}
            after={(
              <span className="flex flex-col items-end gap-1.5">
                <Skeleton visible className="overflow-hidden rounded-md h-5 w-20" />
                <Skeleton visible className="overflow-hidden rounded-md h-4 w-12" />
              </span>
            )}
          >
            <Skeleton visible className="overflow-hidden rounded-md h-5 w-28" />
          </Cell>
        ))}
      </div>
    </div>
  )
}

function EmptyCard({ children }: { children: ReactNode }) {
  return <div className="rounded-xl bg-tg-section py-2">{children}</div>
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

function ShownDetail({ tx, address, exchangeAddress }: { tx: TransactionItem, address: string, exchangeAddress?: string }) {
  const { t } = useTranslation()
  const resolve = useContactResolver()
  const { sent, counterparty, isExchange } = classify(tx, address, exchangeAddress)
  const contact = isExchange ? undefined : resolve(counterparty)
  const title = isExchange ? t('wallet.history.exchangeService', 'Gasless exchange') : contact?.name ?? shortAddress(counterparty)
  return <TransactionDetail tx={tx} sent={sent} title={title} avatar={<RowAvatar address={counterparty} contact={contact} isExchange={isExchange} />} />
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
  const [shown, setShown] = useState<TransactionItem | null>(null)
  const exchangeAddress = useExchangeAddress()
  const activity = useActivity(wallet.address)
  const items = useMemo(
    () => filter === 'batch' ? undefined : activity.items?.filter(tx => matches(filter, tx, wallet.address, exchangeAddress)),
    [filter, activity.items, wallet.address, exchangeAddress],
  )
  const groups = useMemo(() => groupByDay(items ?? []), [items])

  const onOpen = (tx: TransactionItem) => {
    setShown(tx)
    setOpen(tx)
  }

  const showMore = activity.hasNextPage && (
    <Section>
      <ButtonCell className="justify-center" disabled={activity.isFetchingNextPage} onClick={activity.fetchNextPage}>
        {activity.isFetchingNextPage ? <Spinner size="s" /> : t('activity.showMore', 'Show older')}
      </ButtonCell>
    </Section>
  )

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
        <Placeholder
          header={t('wallet.history.emptyTitle', 'No transactions yet')}
          description={<span className="text-ds-text-secondary">{t('activity.emptyText', 'Your sends and deposits will show up here.')}</span>}
          action={<Button mode="bezeled" size="m" className="!min-h-11" onClick={() => navigateForward(receivePath('home'))}>{t('home.empty.button', 'Receive USDT')}</Button>}
        >
          <Sticker name={STICKER_FOR.activityEmpty} size={64} />
        </Placeholder>
      </EmptyCard>
    )
  }
  else if (!groups.length) {
    body = (
      <>
        <EmptyCard>
          <Placeholder
            header={t('activity.filteredEmptyTitle', 'Nothing here yet')}
            description={<span className="text-ds-text-secondary">{activity.hasNextPage ? t('activity.filteredEmptyMore', 'No matches in recent activity. Load older transactions to look further.') : t('activity.filteredEmptyText', 'No transactions of this kind yet.')}</span>}
          >
            <Sticker name={STICKER_FOR.activityEmpty} size={64} />
          </Placeholder>
        </EmptyCard>
        {showMore}
      </>
    )
  }
  else {
    body = (
      <>
        {groups.map(g => (
          <DaySection key={g.key} title={dayLabel(g.key)}>
            {g.items.map(tx => <ActivityRow key={tx.txid} tx={tx} address={wallet.address} exchangeAddress={exchangeAddress} onOpen={onOpen} />)}
          </DaySection>
        ))}
        {showMore}
      </>
    )
  }

  return (
    <div className="flex w-full flex-col gap-4 [&_section]:!m-0">
      <LargeTitle weight="1" Component="h1" className="pt-2 text-ds-text">{t('activity.title', 'Activity')}</LargeTitle>
      <FilterChips
        label={t('activity.filter.label', 'Filter')}
        value={filter}
        onChange={setFilter}
        items={[
          { value: 'all', label: t('activity.filter.all', 'All') },
          { value: 'sent', label: t('activity.filter.sent', 'Sent') },
          { value: 'received', label: t('activity.filter.received', 'Received') },
          { value: 'exchange', label: t('activity.filter.exchange', 'Exchange') },
          // Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007).
          ...(isExternalWallet(wallet) ? [] : [{ value: 'batch' as const, label: t('activity.filter.batch', 'Batch') }]),
        ]}
      />
      <div className="flex flex-col gap-5">{body}</div>
      <Modal
        className="!bg-ds-bg"
        open={!!open}
        onOpenChange={o => !o && setOpen(null)}
        header={<ModalHeader>{t('transaction.details', 'Transaction details')}</ModalHeader>}
      >
        {shown && <ShownDetail tx={shown} address={wallet.address} exchangeAddress={exchangeAddress} />}
      </Modal>
      <TabBar />
    </div>
  )
}
