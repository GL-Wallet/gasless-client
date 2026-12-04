import { CreateBatch } from '@/features/Batch'
import { LargeTitle } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { useParams } from 'wouter'
import { useHistoryState } from 'wouter/use-browser-location'

export function CreateBatchPage() {
  const { t } = useTranslation()

  const { id } = useParams()
  const state = useHistoryState()

  return (
    <div className="flex w-full flex-1 flex-col gap-4">
      <LargeTitle weight="1" Component="h1" className="pt-2 text-ds-text">
        {id ? t('payroll.retry.title', 'Retry failed transfers') : t('payroll.review.title', 'Review batch')}
      </LargeTitle>
      <CreateBatch id={id} txs={state?.txs} />
    </div>
  )
}
