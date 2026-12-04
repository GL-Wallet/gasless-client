import type { UseFormReturn } from 'react-hook-form'
import type { BatchInputFormValues } from '../Batch.typings'
import { Textarea } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

interface BatchInputFormProps {
  form: UseFormReturn<BatchInputFormValues>
  /** Some lines are invalid: the field shows the error state. */
  invalid?: boolean
}

/** One transfer per line: "address amount". Same form state as before (react-hook-form). */
export function BatchInputForm({ form, invalid }: BatchInputFormProps) {
  const { t } = useTranslation()
  return (
    <form className="rounded-2xl bg-tg-section [&_label]:!bg-transparent [&_textarea]:!bg-transparent [&_textarea]:min-h-[220px] [&_textarea]:font-mono [&_textarea]:text-[13px] [&_textarea]:leading-5" onSubmit={e => e.preventDefault()}>
      <Textarea
        header={t('payroll.create.field', 'Recipients and amounts')}
        status={invalid ? 'error' : 'default'}
        rows={10}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={'TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit 100\nTHQbYWkPDChusW8gNSmrsHeM3Nd8NgrawJ 50'}
        {...form.register('value')}
      />
    </form>
  )
}
