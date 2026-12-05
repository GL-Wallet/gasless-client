import type { BatchTypesDto } from '@/shared/api/batch'
import NumberFlow from '@number-flow/react'
import { Button, Cell, LargeTitle, Skeleton, Subheadline } from '@telegram-apps/telegram-ui'
import { ExternalLink, FileDown, Repeat } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { Redirect, useParams } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { useWallet } from '@/entities/wallet'
import { batchStatusLook, batchTotal, BatchTxList, saveTextFile, toCsv } from '@/features/Batch'
import { tronscanAddressLink } from '@/features/social/model/format'
import { batch } from '@/shared/api/batch'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { FilterChips } from '@/shared/ui/filter-chips'
import { AmountDisplay } from '@/shared/ui/walt'

enum EBatchTxTabs {
  All = 'all',
  Success = 'success',
  Failed = 'failed',
  Pending = 'pending',
}

const filterTxs: Record<EBatchTxTabs, (tx: BatchTypesDto.BatchTxDto) => boolean> = {
  [EBatchTxTabs.All]: () => true,
  [EBatchTxTabs.Success]: tx => tx.status === 'SUCCESS',
  [EBatchTxTabs.Pending]: tx => tx.status === 'PENDING' || tx.status === 'IDLE',
  [EBatchTxTabs.Failed]: tx => tx.status === 'FAILED',
}

function DetailSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-2 py-2">
        <Skeleton visible className="overflow-hidden rounded-icon h-4 w-24" />
        <Skeleton visible className="overflow-hidden h-10 w-44 rounded-input" />
        <Skeleton visible className="overflow-hidden rounded-icon h-4 w-32" />
      </div>
      <Skeleton visible className="overflow-hidden h-11 w-full rounded-full" />
      <div className="walt-card">
        {[0, 1, 2, 3].map(i => (
          <Cell key={i} before={<Skeleton visible className="overflow-hidden size-10 rounded-full" />} subtitle={<Skeleton visible className="overflow-hidden rounded-icon mt-1 h-4 w-16" />} after={<Skeleton visible className="overflow-hidden rounded-icon h-5 w-20" />}>
            <Skeleton visible className="overflow-hidden rounded-icon h-5 w-28" />
          </Cell>
        ))}
      </div>
    </div>
  )
}

/** One batch: total and status, per-transfer status with filters, retry for failed transfers. */
export function BatchBySlugPage() {
  const { t, i18n } = useTranslation()

  const [tab, setTab] = useState<EBatchTxTabs>(EBatchTxTabs.All)
  const { id } = useParams()

  const { data, isError, error, refetch } = batch.getBatch.useQuery({
    variables: { batchId: id ?? '' },
    enabled: !!id,
    refetchInterval: 5 * 1000,
  })

  const wallet = useWallet()
  const exportReport = (b: BatchTypesDto.BatchDto) => {
    const csv = toCsv(['address', 'amount', 'status'], b.txs.map(tx => [tx.address, String(tx.amount), tx.status ?? 'IDLE']))
    const ok = saveTextFile(`gasless-batch-${b.id}.csv`, csv)
    if (!ok) {
      void navigator.clipboard?.writeText(csv)
      toast(t('payroll.detail.exportCopied', 'Report copied as CSV. Paste it into a sheet.'))
    }
  }
  const canRetry = data?.status === 'FAILED' || data?.status === 'PARTIALLY_COMPLETED'
  const retryText = t('payroll.detail.retry', 'Retry failed transfers')
  const retry = () => navigate(ROUTES.UPDATE_BATCH.concat(`/${id}`))
  const native = useMainButton(canRetry ? { text: retryText, onClick: retry } : null)

  if (!id) {
    return <Redirect to={ROUTES.HOME} replace />
  }

  const count = (f: EBatchTxTabs) => data?.txs.filter(filterTxs[f]).length ?? 0
  const tabs: { key: EBatchTxTabs, label: string }[] = [
    { key: EBatchTxTabs.All, label: t('batch.items.tabs.all', 'All') },
    { key: EBatchTxTabs.Success, label: t('payroll.tx.sent', 'Sent') },
    { key: EBatchTxTabs.Pending, label: t('payroll.tx.waiting', 'Waiting') },
    { key: EBatchTxTabs.Failed, label: t('payroll.tx.failed', 'Failed') },
  ]

  let body
  if (data) {
    const look = batchStatusLook(data.status, t)
    body = (
      <>
        <m.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={SPRING.layout}
          className="walt-card flex flex-col items-center px-4 pb-4 pt-5 text-center"
          data-testid="batch-detail-hero"
        >
          <Subheadline level="1" weight="2" className={cn('inline-flex items-center gap-1.5 rounded-pill px-3 py-1', look.tile)}>
            <look.Icon className="size-4" aria-hidden />
            {look.label}
          </Subheadline>
          <AmountDisplay
            size="r"
            className="mt-2"
            unit="USDT"
            value={<NumberFlow value={batchTotal(data)} locales={i18n.language} format={{ maximumFractionDigits: 6 }} />}
          />
          <Subheadline level="1" className="mt-1 text-ds-text-secondary">
            {t('payroll.detail.counts', {
              defaultValue: '{{sent}} sent · {{waiting}} waiting · {{failed}} failed',
              sent: count(EBatchTxTabs.Success),
              waiting: count(EBatchTxTabs.Pending),
              failed: count(EBatchTxTabs.Failed),
            })}
          </Subheadline>
          <div className="mt-3 flex flex-wrap justify-center gap-1">
            <Button mode="plain" size="s" className="!min-h-11" before={<FileDown className="size-4" aria-hidden />} data-testid="batch-export" onClick={() => exportReport(data)}>
              {t('payroll.detail.export', 'Export report')}
            </Button>
            <Button mode="plain" size="s" className="!min-h-11" before={<Repeat className="size-4" aria-hidden />} data-testid="batch-repeat" onClick={() => navigateForward(ROUTES.PREPARE_BATCH, { state: { repeat: data.txs.map(tx => ({ address: tx.address, amount: tx.amount })) } })}>
              {t('payroll.detail.repeat', 'Repeat')}
            </Button>
            <Button mode="plain" size="s" className="!min-h-11" before={<ExternalLink className="size-4" aria-hidden />} Component="a" href={tronscanAddressLink(wallet.address)} target="_blank" rel="noreferrer">
              {t('payroll.detail.explorer', 'On Tronscan')}
            </Button>
          </div>
        </m.div>

        <FilterChips
          label={t('activity.filter.label', 'Filter')}
          value={tab}
          onChange={setTab}
          items={tabs.map(({ key, label }) => ({ value: key, label, count: count(key) }))}
        />

        <BatchTxList data={data.txs.filter(filterTxs[tab])} />

        {canRetry && !native && (
          <Button mode="filled" size="l" stretched onClick={retry}>{retryText}</Button>
        )}
      </>
    )
  }
  else if (isError) {
    body = (
      <ErrorPlaceholder
        title={t('batch.stepError.detailsTitle')}
        description={t('batch.stepError.readDescription')}
        error={getErrorInfo(error)}
        onRetry={() => refetch()}
      />
    )
  }
  else {
    body = <DetailSkeleton />
  }

  return (
    <div className="flex w-full flex-1 flex-col gap-5 [&_section]:!m-0">
      <LargeTitle weight="1" Component="h1" className="pt-2 text-ds-text">{t('payroll.detail.title', 'Batch transfer')}</LargeTitle>
      {body}
    </div>
  )
}
