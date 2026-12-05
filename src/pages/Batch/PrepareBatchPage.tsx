import { LargeTitle } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { PrepareBatch } from '@/features/Batch'

export function PrepareBatchPage() {
  const { t } = useTranslation()

  return (
    <div className="flex w-full flex-1 flex-col gap-4">
      <LargeTitle weight="1" Component="h1" className="pt-2 text-ds-text">{t('payroll.create.title', 'New batch transfer')}</LargeTitle>
      <PrepareBatch />
    </div>
  )
}
