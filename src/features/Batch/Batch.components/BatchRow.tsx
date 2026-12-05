import type { TFunction } from 'i18next'
import type { BatchTypesDto } from '@/shared/api/batch'
import { Cell, Navigation, Skeleton } from '@telegram-apps/telegram-ui'
import { AlertTriangle, Check, Clock, Layers, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { SettingsIcon } from '@/shared/ui/walt'
import { formatToken } from '@/widgets/wallet-home'

type BatchStatus = BatchTypesDto.BatchDto['status']
type TxStatus = NonNullable<BatchTypesDto.BatchTxDto['status']>

/** Status word + colour + icon. Colour is never the only signal: the word is always shown. */
export function batchStatusLook(status: BatchStatus, t: TFunction) {
  switch (status) {
    case 'SUCCESS': return { label: t('batch.list.item.status.success', 'Completed'), text: 'text-ds-success', tile: 'bg-ds-success-bg text-ds-success', Icon: Check }
    case 'FAILED': return { label: t('batch.list.item.status.failed', 'Failed'), text: 'text-ds-danger', tile: 'bg-ds-danger-bg text-ds-danger', Icon: X }
    case 'PARTIALLY_COMPLETED': return { label: t('payroll.status.partially', 'Partly sent'), text: 'text-ds-warning', tile: 'bg-ds-warning-bg text-ds-warning', Icon: AlertTriangle }
    case 'PENDING': return { label: t('payroll.status.pending', 'Sending…'), text: 'text-ds-text-secondary', tile: 'bg-ds-accent-tint text-ds-link', Icon: Clock }
    default: return { label: t('payroll.status.idle', 'Waiting to send'), text: 'text-ds-text-secondary', tile: 'bg-ds-accent-tint text-ds-link', Icon: Clock }
  }
}

export function batchTxStatusLook(status: TxStatus | undefined, t: TFunction) {
  switch (status) {
    case 'SUCCESS': return { label: t('payroll.tx.sent', 'Sent'), text: 'text-ds-success', Icon: Check }
    case 'FAILED': return { label: t('payroll.tx.failed', 'Failed'), text: 'text-ds-danger', Icon: X }
    case 'PENDING': return { label: t('payroll.status.pending', 'Sending…'), text: 'text-ds-text-secondary', Icon: Clock }
    default: return { label: t('payroll.tx.waiting', 'Waiting'), text: 'text-ds-text-secondary', Icon: Clock }
  }
}

export function batchTotal(batch: Pick<BatchTypesDto.BatchDto, 'txs'>) {
  return batch.txs.reduce((sum, tx) => sum + tx.amount, 0)
}

/**
 * One batch in a list: layers tile, the total as the title, "12 transfers ·
 * Partly sent" (icon + word, never colour alone) under it, chevron to the
 * detail. Amount first so nothing has to share a line with it at 360 px.
 */
export function BatchRow({ batch, onOpen }: { batch: BatchTypesDto.BatchDto, onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation()
  const look = batchStatusLook(batch.status, t)
  const count = t('payroll.row', { defaultValue: '{{count}} transfers', count: batch.txs.length })
  const total = formatToken(batchTotal(batch), AVAILABLE_TOKENS.USDT, i18n.language)
  return (
    <Cell
      Component="button"
      type="button"
      className="w-full text-left"
      aria-label={`${total}, ${count}, ${look.label}`}
      before={(
        <SettingsIcon color="indigo"><Layers /></SettingsIcon>
      )}
      subtitle={(
        <span className="inline-flex flex-wrap items-center gap-x-1.5">
          <span className="text-ds-text-secondary">{count}</span>
          <span aria-hidden className="text-ds-text-secondary">·</span>
          <span className={cn('inline-flex items-center gap-1', look.text)}>
            <look.Icon className="size-3.5" aria-hidden />
            {look.label}
          </span>
        </span>
      )}
      after={<Navigation />}
      onClick={() => {
        hapticImpact('light')
        onOpen(batch.id)
      }}
    >
      <span className="tabular whitespace-nowrap">{total}</span>
    </Cell>
  )
}

export function BatchRowSkeleton() {
  return (
    <Cell before={<Skeleton visible className="overflow-hidden size-[30px] rounded-[8px]" />} subtitle={<Skeleton visible className="overflow-hidden rounded-md mt-1 h-4 w-24" />} after={<Skeleton visible className="overflow-hidden rounded-md h-5 w-20" />}>
      <Skeleton visible className="overflow-hidden rounded-md h-5 w-28" />
    </Cell>
  )
}
