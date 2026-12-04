import type { BatchTypesDto } from '@/shared/api/batch'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Placeholder, Section } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { BatchRow, BatchRowSkeleton } from './BatchRow'

/**
 * Batch transfers as inset rows. Each opens its detail, where failed and
 * partly sent batches offer "Retry failed transfers" (it used to be a button
 * nested inside the row). Skeleton rows while loading, Placeholder when empty.
 */
export function BatchList({ data }: { data: BatchTypesDto.BatchDto[] | undefined }) {
  const { t } = useTranslation()

  if (!data) {
    return <Section>{[0, 1, 2, 3].map(i => <BatchRowSkeleton key={i} />)}</Section>
  }

  if (data.length === 0) {
    return (
      <div className="rounded-xl bg-tg-section py-2">
        <Placeholder
          header={t('activity.batch.emptyTitle', 'No batch transfers yet')}
          description={<span className="text-ds-text-secondary">{t('payroll.emptyText', 'Paste a list of addresses and amounts, check the fee, sign once.')}</span>}
        >
          <Sticker name={STICKER_FOR.payrollIntro} size={64} />
        </Placeholder>
      </div>
    )
  }

  return (
    <Section>
      {data.map(batch => (
        <BatchRow key={batch.id} batch={batch} onOpen={id => navigateForward(ROUTES.BATCH.concat(`/${id}`))} />
      ))}
    </Section>
  )
}
