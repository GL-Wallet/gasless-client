import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { hapticImpact, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ModalHeader } from '@/shared/ui/modal-header'
import { InlineStatus } from '@/shared/ui/status'
import { formatToken } from '@/widgets/wallet-home'
import { Button, Caption, Cell, Modal, Navigation, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { BookOpen, Check, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { BatchInputForm } from './Batch.components/Form'
import { PayrollSteps } from './Batch.components/PayrollSteps'
import { MAX_BATCH_LENGTH, MIN_BATCH_LENGTH } from './Batch.constants'
import { usePrepareBatch } from './Batch.hooks/usePrepareBatch'

const EXAMPLE = [
  'TV5R5JTud2iTkneKT8MFShxPGkRw5TaHit 100',
  'THQbYWkPDChusW8gNSmrsHeM3Nd8NgrawJ 50',
  'TNCn58hYvZN1hMw5vurCz3LvV6oA2JvPQZ 5.5',
  'TBQXxo7f5V8xDH2UAq1Liiso4M365K91nv 23.4',
]

function Mark({ ok }: { ok: boolean }) {
  return (
    <span aria-hidden className={cn('flex size-6 items-center justify-center rounded-full', ok ? 'bg-ds-success-bg text-ds-success' : 'bg-ds-danger-bg text-ds-danger')}>
      {ok ? <Check className="size-4" /> : <X className="size-4" />}
    </span>
  )
}

/**
 * Create a batch: paste lines, see the check live, continue to the review.
 * Parsing, limits and the hand-off to CREATE_BATCH (history state) are unchanged.
 */
export function PrepareBatch() {
  const { t, i18n } = useTranslation()
  const [exampleOpen, setExampleOpen] = useState(false)

  const {
    form: batchInputForm,
    submit,
    processBatchInput,
  } = usePrepareBatch({
    onSubmit({ value }) {
      const { valid } = processBatchInput(value)

      navigate(ROUTES.CREATE_BATCH, {
        state: {
          txs: valid,
        },
      })
    },
  })

  const value = batchInputForm.watch('value')
  const { valid, invalid } = processBatchInput(value)
  const inRange = valid.length >= MIN_BATCH_LENGTH && valid.length <= MAX_BATCH_LENGTH
  const canContinue = inRange
  const total = valid.reduce((sum, tx) => sum + tx.amount, 0)
  const hasInput = value.trim().length > 0

  const buttonText = valid.length > 0
    ? t('payroll.create.continueCount', { defaultValue: 'Review {{count}} transfers', count: valid.length })
    : t('batch.button.continue', 'Continue')
  const native = useMainButton({ text: buttonText, onClick: submit, enabled: canContinue })

  const rangeText = t('payroll.create.range', { defaultValue: 'From {{min}} to {{max}} transfers', min: MIN_BATCH_LENGTH, max: MAX_BATCH_LENGTH })

  return (
    <div className="flex flex-1 flex-col gap-5 [&_section]:!m-0">
      <PayrollSteps step={1} />
      <InlineStatus tone="info" title={t('payroll.create.usdtOnly', 'USDT on TRON only')}>
        <Subheadline level="1" className="text-ds-text">{t('payroll.create.usdtOnlyText', 'One line per transfer: a TRON address, a space, the USDT amount.')}</Subheadline>
      </InlineStatus>

      <BatchInputForm form={batchInputForm} invalid={invalid.length > 0} />

      <Section
        header={<Section.Header className="[&_*]:!normal-case">{t('payroll.create.check', 'Check')}</Section.Header>}
        footer={!canContinue && hasInput
          ? <Section.Footer><Caption level="1" className="block text-ds-text-secondary">{valid.length < MIN_BATCH_LENGTH ? t('payroll.create.needMore', { defaultValue: 'Add at least {{min}} valid lines to continue.', min: MIN_BATCH_LENGTH }) : t('payroll.create.tooMany', { defaultValue: 'Split the list: at most {{max}} transfers per batch.', max: MAX_BATCH_LENGTH })}</Caption></Section.Footer>
          : undefined}
      >
        {[
          <Cell key="valid" before={<Mark ok />} after={<span className="tabular text-ds-text">{valid.length}</span>}>
            {t('payroll.create.valid', 'Ready to send')}
          </Cell>,
          invalid.length > 0 && (
            <Cell
              key="invalid"
              multiline
              before={<Mark ok={false} />}
              after={<span className="tabular text-ds-danger">{invalid.length}</span>}
              subtitle={(
                <span className="block max-h-24 overflow-y-auto break-all font-mono text-[12px] leading-4 text-ds-danger">
                  {invalid.map(({ address, amount }, i) => <span key={i} className="block">{`${address ?? ''} ${Number.isNaN(amount) ? '' : amount ?? ''}`.trim() || '?'}</span>)}
                </span>
              )}
            >
              {t('payroll.create.invalid', 'Lines to fix')}
            </Cell>
          ),
          <Cell key="range" before={<Mark ok={inRange} />}>
            {rangeText}
          </Cell>,
          valid.length > 0 && (
            <Cell key="total" after={<span className="tabular font-semibold text-ds-text">{formatToken(total, AVAILABLE_TOKENS.USDT, i18n.language)}</span>}>
              <span className="font-semibold">{t('payroll.summary.total', 'Total to send')}</span>
            </Cell>
          ),
        ].filter(Boolean)}
      </Section>

      <Section>
        <Cell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<BookOpen className="size-5 text-ds-link" aria-hidden />}
          after={<Navigation />}
          onClick={() => {
            hapticImpact('light')
            setExampleOpen(true)
          }}
        >
          {t('payroll.create.example', 'See the format')}
        </Cell>
      </Section>

      {!native && (
        <Button mode="filled" size="l" stretched disabled={!canContinue} onClick={submit}>
          {buttonText}
        </Button>
      )}

      <Modal
        className="!bg-ds-bg"
        open={exampleOpen}
        onOpenChange={setExampleOpen}
        header={<ModalHeader>{t('batch.example.title', 'Input format example')}</ModalHeader>}
      >
        <Subheadline level="1" Component="div" className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1 text-ds-text">
          <p>{t('payroll.example.lead', 'One transfer per line: the TRON address, a space, then the USDT amount.')}</p>
          <pre className="overflow-x-auto rounded-xl bg-tg-section p-3 font-mono text-[12px] leading-5 text-ds-text">{EXAMPLE.join('\n')}</pre>
          <ul className="list-disc space-y-1 pl-5 text-ds-text-secondary">
            <li>{t('payroll.example.rule1', 'Addresses start with T')}</li>
            <li>{t('payroll.example.rule2', 'Amounts are positive; a comma or a dot works as the decimal mark')}</li>
            <li>{rangeText}</li>
          </ul>
        </Subheadline>
      </Modal>
    </div>
  )
}
