import type { BatchTypesDto } from '@/shared/api/batch'
import NumberFlow from '@number-flow/react'
import { Button, ButtonCell, Caption, Section, Spinner, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { getPrivateKeyAsync, useWallet } from '@/entities/wallet'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { SPRING } from '@/shared/lib/motion'
import { hapticNotify, useMainButton } from '@/shared/lib/telegram'
import { PillActions } from '@/shared/ui/bottom-actions'
import { ErrorState } from '@/shared/ui/error-state'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { AmountDisplay } from '@/shared/ui/walt'
import { formatToken } from '@/widgets/wallet-home'
import { BatchStepError } from './Batch.components/BatchStepError'
import { BatchSummary } from './Batch.components/BatchSummary'
import { BatchTxList } from './Batch.components/BatchTxList'
import { PayrollSteps } from './Batch.components/PayrollSteps'
import {
  StepAlert,
  stepAlertContentMap,
} from './Batch.components/StepAlert'
import { saveList } from './Batch.model/saved-lists'
import {
  EBatchStep,
  EStepStatus,
  EWorkflowStatus,
  useCreateBatchStore,
} from './Batch.stores/store'

interface BatchProps {
  id?: string | undefined
  txs?: BatchTypesDto.BatchTxDto[] | undefined
}

// Todo: sign trx fee tx

/** Recipients shown before "Show all" on the review. */
const PREVIEW_ROWS = 5

export function CreateBatch({ id, txs }: BatchProps) {
  const { t, i18n } = useTranslation()
  const [showAll, setShowAll] = useState(false)

  const [isLoading, setIsLoading] = useState(false)
  const [submitError, setSubmitError] = useState<unknown>(null)

  const wallet = useWallet()
  const store = useCreateBatchStore()

  const {
    rawTransactions,
    workflowStatus,
    steps,
    currentProcessingStep,
    initializeBatch,
    userConfirmsTransactions,
    retryStep,
    abortBatch,
    totalEstimatedFee,
    lastError,
  } = store

  useEffect(() => {
    initializeBatch({
      batchIdToLoad: id,
      transactionsToProcess: txs,
    })
  }, [id, initializeBatch, txs])

  const cancel = async () => {
    abortBatch()

    await initializeBatch({
      batchIdToLoad: id,
      transactionsToProcess: txs,
    })
  }

  const balance = wallet.balances.USDT
  const totalAmount = rawTransactions.reduce((acc, tx) => acc + tx.amount, 0)
  const additionalFee = rawTransactions.length * 0.35
  const totalFee = totalEstimatedFee + additionalFee

  // Synchronous guard: a native MainButton can fire twice before isLoading re-renders.
  const submittingRef = useRef(false)
  const handleSubmit = async () => {
    if (submittingRef.current)
      return
    submittingRef.current = true
    setIsLoading(true)
    setSubmitError(null)

    try {
      const privateKey = await getPrivateKeyAsync()

      if (privateKey) {
        const balance = await tronService.fetchBalances(
          wallet.address,
          privateKey,
        )

        // An unreadable balance is not a zero balance: refuse rather than guess.
        if (!balance) {
          toast.error(t('batch.error.default'))
        }
        else if (balance.TRX < totalFee) {
          toast.error(t('batch.error.insufficientTRXBalance'))
        }
        else if (balance.USDT < totalAmount) {
          toast.error(t('batch.error.insufficientUSDTBalance'))
        }
        else {
          await userConfirmsTransactions()
        }
      }
      else {
        toast.error(t('batch.error.default'))
      }
    }
    catch (error) {
      console.error('Batch confirm failed:', error)
      setSubmitError(error)
    }
    finally {
      submittingRef.current = false
      setIsLoading(false)
    }
  }

  // Specific "not enough TRX" text for fee errors, when the details are known.
  const insufficientFeeText = (error: unknown): string | undefined => {
    const details = extractErrorDetails(error)
    if (!details || details.actualBalance === undefined || details.requiredFee === undefined)
      return undefined
    return t('batch.steps.feeTransactionPreparation.error.insufficientFee.detailed', {
      actualBalance: details.actualBalance,
      requiredFee: details.requiredFee,
      missing: (details.requiredFee - details.actualBalance).toFixed(2),
    })
  }

  useEffect(() => {
    if (currentProcessingStep) {
      console.warn(steps[currentProcessingStep])
    }

    if (lastError) {
      console.warn(lastError)
    }
  }, [currentProcessingStep, lastError, steps])

  // One primary action per state, on Telegram's MainButton (in-page fallback below).
  const isReview = currentProcessingStep === EBatchStep.TransactionConfirmation
    && [EStepStatus.WaitingForUserInput, EStepStatus.Pending, EStepStatus.Error].includes(steps[EBatchStep.TransactionConfirmation].status)
  // While the sign sheet is open it holds the action: the native button steps aside.
  const signSheetOpen = isReview && steps[EBatchStep.TransactionConfirmation].status === EStepStatus.Pending
  const succeeded = workflowStatus === EWorkflowStatus.Succeeded
  const [listSaved, setListSaved] = useState(false)
  const saveDoneList = async () => {
    try {
      const name = t('payroll.save.dated', { defaultValue: 'Payroll {{date}}', date: new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' }).format(new Date()) })
      await saveList(name, rawTransactions.map(tx => ({ address: tx.address, amount: tx.amount.toFixed(6) })))
      hapticNotify('success')
      setListSaved(true)
      toast.success(t('payroll.save.done', 'List saved. Find it under “Saved lists” next time.'))
    }
    catch {
      hapticNotify('error')
      toast.error(t('payroll.save.failed', 'Could not save the list. Try again.'))
    }
  }
  const sendText = t('payroll.review.send', { defaultValue: 'Send {{amount}}', amount: formatToken(totalAmount, AVAILABLE_TOKENS.USDT, i18n.language) })
  const viewText = t('payroll.done.view', 'View batch transfers')
  const goToList = () => navigate(ROUTES.BATCH, { replace: true })
  const mainParams = (!id && !txs?.length)
    ? null
    : isReview && !signSheetOpen
      ? { text: sendText, onClick: handleSubmit, loading: isLoading, enabled: !(isLoading || currentProcessingStep !== EBatchStep.TransactionConfirmation) }
      : succeeded
        ? { text: viewText, onClick: goToList }
        : null
  const native = useMainButton(mainParams)

  // Opened without a batch id or transfers (e.g. a reload lost the list):
  // say what to do instead of a raw initialization error.
  if (!id && !txs?.length) {
    return (
      <div className="flex flex-1 flex-col">
        <ErrorState
          title={t('batch.stepError.emptyTitle')}
          description={t('batch.stepError.emptyDescription')}
          actions={(
            <Button
              type="button"
              mode="bezeled"
              size="m"
              onClick={() => navigate(ROUTES.WALLET_TRANSFER, { replace: true })}
            >
              {t('batch.stepError.emptyButton')}
            </Button>
          )}
        />
      </div>
    )
  }

  const at = (step: EBatchStep, status: EStepStatus) =>
    currentProcessingStep === step && steps[step].status === status
  const recipients = rawTransactions as BatchTypesDto.BatchTxDto[]
  const visibleRecipients = showAll ? recipients : recipients.slice(0, PREVIEW_ROWS)

  return (
    <div className="flex flex-1 flex-col gap-5 [&_section]:!m-0">
      <PayrollSteps step={succeeded || steps[EBatchStep.TransactionConfirmation].status === EStepStatus.Success ? 3 : 2} />
      {/* Initialization */}
      {at(EBatchStep.Initialization, EStepStatus.Idle) && <StepAlert {...stepAlertContentMap.Initialization.idle!} />}
      {at(EBatchStep.Initialization, EStepStatus.Pending) && <StepAlert {...stepAlertContentMap.Initialization.pending!} />}
      {at(EBatchStep.Initialization, EStepStatus.Error) && (
        <BatchStepError
          {...stepAlertContentMap.Initialization.error!}
          description={t('batch.stepError.initDescription')}
          error={steps[EBatchStep.Initialization].error}
          onRetry={() => retryStep(EBatchStep.Initialization)}
        />
      )}

      {/* FeeLoading */}
      {at(EBatchStep.FeeLoading, EStepStatus.Pending) && <StepAlert {...stepAlertContentMap.FeeLoading.pending!} />}
      {at(EBatchStep.FeeLoading, EStepStatus.Error) && (
        <BatchStepError
          {...stepAlertContentMap.FeeLoading.error!}
          error={steps[EBatchStep.FeeLoading].error}
          onRetry={() => retryStep(EBatchStep.FeeLoading)}
        />
      )}

      {/* TransactionConfirmation - WaitingForUserInput, Pending, Error: the review */}
      {isReview && (
        <>
          <div className="walt-card flex flex-col items-center px-4 pb-4 pt-5 text-center">
            <Subheadline level="1" className="text-ds-text-secondary">{t('payroll.review.lead', 'You send')}</Subheadline>
            <AmountDisplay
              size="r"
              unit="USDT"
              value={<NumberFlow value={totalAmount} locales={i18n.language} format={{ maximumFractionDigits: 6 }} />}
              sub={t('payroll.review.to', { defaultValue: 'to {{count}} addresses', count: recipients.length })}
            />
          </div>

          <BatchSummary
            balance={balance}
            totalAmount={totalAmount}
            estimatedFee={totalEstimatedFee}
            additionalFee={additionalFee}
            totalFee={totalFee}
          />

          <div className="flex flex-col">
            <BatchTxList
              data={visibleRecipients}
              withStatus={false}
              header={t('payroll.review.recipients', { defaultValue: 'Recipients · {{count}}', count: recipients.length })}
            />
            {recipients.length > PREVIEW_ROWS && !showAll && (
              <Section className="-mt-px">
                <ButtonCell className="justify-center" onClick={() => setShowAll(true)}>
                  {t('payroll.review.showAll', { defaultValue: 'Show all {{count}}', count: recipients.length })}
                </ButtonCell>
              </Section>
            )}
          </div>

          {submitError !== null && (
            <ErrorState
              title={t('batch.stepError.confirmTitle')}
              error={getErrorInfo(submitError)}
            />
          )}

          {!native && (
            <Button
              mode="filled"
              size="l"
              stretched
              loading={isLoading}
              onClick={handleSubmit}
              disabled={isLoading || currentProcessingStep !== EBatchStep.TransactionConfirmation}
            >
              {sendText}
            </Button>
          )}
        </>
      )}

      {/* TransactionPreparation */}
      {at(EBatchStep.TransactionPreparation, EStepStatus.Pending) && (
        <>
          <StepAlert {...stepAlertContentMap.TransactionPreparation.pending!} />
          <ProgressBar progress={steps[EBatchStep.TransactionPreparation].progress} />
          <Button
            type="button"
            mode="gray"
            size="l"
            stretched
            onClick={cancel}
            disabled={workflowStatus !== EWorkflowStatus.Running}
          >
            {t('batch.button.cancel', 'Cancel')}
          </Button>
        </>
      )}
      {at(EBatchStep.TransactionPreparation, EStepStatus.Error) && (
        <BatchStepError
          {...stepAlertContentMap.TransactionPreparation.error!}
          error={steps[EBatchStep.TransactionPreparation].error}
          onRetry={() => retryStep(EBatchStep.TransactionPreparation)}
        />
      )}

      {/* FeeTransactionPreparation */}
      {at(EBatchStep.FeeTransactionPreparation, EStepStatus.Pending) && <StepAlert {...stepAlertContentMap.FeeTransactionPreparation.pending!} />}
      {at(EBatchStep.FeeTransactionPreparation, EStepStatus.Error) && (
        <BatchStepError
          {...stepAlertContentMap.FeeTransactionPreparation.error!}
          description={insufficientFeeText(steps[EBatchStep.FeeTransactionPreparation].error)}
          error={steps[EBatchStep.FeeTransactionPreparation].error}
          onRetry={() => retryStep(EBatchStep.FeeTransactionPreparation)}
        />
      )}

      {/* TransactionSending */}
      {at(EBatchStep.TransactionSending, EStepStatus.Pending) && <StepAlert {...stepAlertContentMap.TransactionSending.pending!} />}
      {at(EBatchStep.TransactionSending, EStepStatus.Error) && (
        <BatchStepError
          {...stepAlertContentMap.TransactionSending.error!}
          description={
            insufficientFeeText(steps[EBatchStep.TransactionSending].error)
            ?? t('batch.stepError.sendingDescription')
          }
          error={steps[EBatchStep.TransactionSending].error}
          onRetry={() => retryStep(EBatchStep.TransactionSending)}
        />
      )}

      {/* Workflow Status - Succeeded */}
      {succeeded && (
        <>
          <div className="flex flex-col items-center pt-4 text-center" data-testid="batch-sent">
            <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop}>
              <Sticker name={STICKER_FOR.payrollDone} size={96} />
            </m.div>
            <Title level="2" weight="1" Component="h2" className="mt-3 !text-ds-text">{t('payroll.done.title', 'Batch submitted')}</Title>
            <AmountDisplay size="r" className="mt-1" unit="USDT" value={<NumberFlow value={totalAmount} locales={i18n.language} format={{ maximumFractionDigits: 6 }} />} />
            <Subheadline level="1" Component="p" className="mt-1 max-w-[300px] text-balance text-ds-text-secondary">
              {t('payroll.done.text', { defaultValue: '{{count}} transfers are on their way. Each row shows its own status in the batch.', count: recipients.length })}
            </Subheadline>
          </div>
          {!listSaved && (
            // The shared secondary pill (same as every other secondary action).
            <div data-testid="batch-done-save">
              <PillActions secondary={{ label: t('payroll.rows.save', 'Save as payroll list'), onClick: () => void saveDoneList() }} />
            </div>
          )}
          {!native && (
            <Button mode="filled" size="l" stretched onClick={goToList}>
              {viewText}
            </Button>
          )}
        </>
      )}
    </div>
  )
}

export function Loader() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Spinner size="l" />
    </div>
  )
}

/** Determinate progress (transform only; the bar does not animate width). */
export function ProgressBar({ progress }: { progress: number }) {
  const { t } = useTranslation()
  const value = Math.max(0, Math.min(100, Math.round(progress)))
  return (
    <div className="flex flex-col items-center gap-2 px-4">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label={t('payroll.progress', 'Preparing transfers')}
        className="h-1.5 w-full overflow-hidden rounded-full bg-ds-fill-strong"
      >
        <div
          className="h-full w-full origin-left rounded-full bg-ds-accent transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${value / 100})` }}
        />
      </div>
      <Caption level="1" className="tabular text-ds-text-secondary">{`${value}%`}</Caption>
    </div>
  )
}

/** @deprecated kept for imports elsewhere; use ProgressBar. */
export const CircleLoader = ProgressBar

/**
 * Extracts error details from API errors, specifically for InsufficientFeeError
 */
function extractErrorDetails(error: any):
  | {
    actualBalance?: number
    requiredFee?: number
    errorType?: string
  }
  | undefined {
  if (!error)
    return undefined

  // Check if error is an AxiosError with response data
  const errorData = error?.response?.data || error?.data || error
  const errorMessage
    = error?.message || errorData?.message || String(error || '')

  // Check if it's an InsufficientFeeError
  const isInsufficientFeeError
    = errorMessage.includes('InsufficientFeeError')
      || errorMessage.includes('balance is less than required fee')
      || errorMessage.includes('required fee minimum')
      || errorData?.name === 'InsufficientFeeError'
      || error?.name === 'InsufficientFeeError'

  if (isInsufficientFeeError) {
    // Try to extract from error data (backend may send structured error)
    let actualBalance = errorData?.actualBalance
    let requiredFee = errorData?.requiredFee || errorData?.expectedMinFee

    // If not in data, try to parse from message
    // Example: "User balance is less than required fee minimum (28)."
    if (actualBalance === undefined || requiredFee === undefined) {
      // Try to extract required fee from message (e.g., "minimum (28)")
      const feeMatch = errorMessage.match(
        /minimum\s*\((\d+(?:\.\d*)?)\)|required\D*(\d+\.?\d*)/i,
      )
      if (feeMatch) {
        requiredFee = Number.parseFloat(feeMatch[1] || feeMatch[2])
      }

      // Try to extract actual balance from message or error data
      if (actualBalance === undefined) {
        // Check if there's a balance mentioned in the error
        const balanceMatch = errorMessage.match(/balance\D*(\d+\.?\d*)/i)
        if (balanceMatch) {
          actualBalance = Number.parseFloat(balanceMatch[1])
        }
        // Also check error data for actualBalance
        else if (errorData?.actualBalance !== undefined) {
          actualBalance
            = typeof errorData.actualBalance === 'number'
              ? errorData.actualBalance
              : Number.parseFloat(errorData.actualBalance)
        }
      }

      // If we still don't have requiredFee, try to get it from error data
      if (
        requiredFee === undefined
        && errorData?.expectedMinFee !== undefined
      ) {
        requiredFee
          = typeof errorData.expectedMinFee === 'number'
            ? errorData.expectedMinFee
            : Number.parseFloat(errorData.expectedMinFee)
      }
    }
    else {
      // Convert to numbers if they're strings
      actualBalance
        = typeof actualBalance === 'number'
          ? actualBalance
          : Number.parseFloat(actualBalance)
      requiredFee
        = typeof requiredFee === 'number'
          ? requiredFee
          : Number.parseFloat(requiredFee)
    }

    // Only return if we have both values
    if (
      actualBalance !== undefined
      && !Number.isNaN(actualBalance)
      && requiredFee !== undefined
      && !Number.isNaN(requiredFee)
    ) {
      return {
        actualBalance,
        requiredFee,
        errorType: 'InsufficientFeeError',
      }
    }
  }

  return undefined
}
