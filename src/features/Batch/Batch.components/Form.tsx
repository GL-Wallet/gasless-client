import type { UseFormReturn } from 'react-hook-form'
import type { BatchInputFormValues } from '../Batch.typings'
import { TextArea } from '@/shared/ui/form'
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
    <form onSubmit={e => e.preventDefault()}>
      <TextArea
        label={t('payroll.create.field', 'Recipients and amounts')}
        id="batch-input"
        error={invalid}
        mono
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
