import type { CheckFlow, CheckStep } from '../model/flow'
import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, shareURL, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { AmountDisplay } from '@/shared/ui/walt'
import { useQuery } from '@tanstack/react-query'
import { Button, Caption, Cell, Checkbox, Headline, IconButton, Section, Subheadline, Tappable } from '@telegram-apps/telegram-ui'
import { Check, Copy, QrCode } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { navigate } from 'wouter/use-browser-location'
import { amountTextToUnits, balancePresetText, numberToUnits, unitsToApiAmount, USDT_UNIT } from '../../model/amount'
import { useNumberFormat } from '../../model/useNumberFormat'
import { Amount } from '../../ui/kit/Amount'
import { AmountField } from '../../ui/kit/AmountField'
import { Illustration } from '../../ui/kit/Illustration'
import { InfoRows } from '../../ui/kit/InfoRows'
import { PageIntro } from '../../ui/kit/PageIntro'
import { useSnack } from '../../ui/kit/Snack'
import { Steps } from '../../ui/kit/Steps'
import { checkCostTrx } from '../model/cost'
import { useCheckFlowStore } from '../model/flow'
import { useCreateCheck } from '../model/useCreateCheck'
import { CheckWarnings } from './CheckWarnings'
import '../../ui/social.css'

const MIN_CHECK_UNITS = USDT_UNIT // 1 USDT
/** An address with no USDT: the relay fee for it is the worst case (funding and claim). */
const EMPTY_ADDRESS = 'T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb'

/**
 * Create a check (spec 003 §5, redesign spec 016): amount, then review with the
 * four warnings and a required checkbox, then the passcode. Progress and the
 * finished check survive the passcode screen (flow store).
 */
export function CreateCheckPage() {
  const flow = useCheckFlowStore(s => s.flow)
  if (flow.phase === 'working')
    return <CheckProgress flow={flow} />
  if (flow.phase === 'created')
    return <CreatedCheck flow={flow} />
  if (flow.phase === 'error')
    return <CheckFailed flow={flow} />
  return <CheckForm />
}

function CheckForm() {
  const { t } = useTranslation()
  const f = useNumberFormat()
  const wallet = useWallet()
  const createCheck = useCreateCheck()
  const [step, setStep] = useState<'amount' | 'review'>('amount')
  const [amount, setAmount] = useState('')
  const [accepted, setAccepted] = useState(false)
  const units = amountTextToUnits(amount)
  const parsed = unitsToApiAmount(units)
  const usdtUnits = numberToUnits(wallet.balances.USDT)

  const fee = useQuery({
    queryKey: ['check-empty-fee'],
    queryFn: async () => (await api.transferInfo(EMPTY_ADDRESS)).fee,
    retry: 1,
    staleTime: 5 * 60_000,
  })
  const cost = fee.data !== undefined ? checkCostTrx(fee.data) : null

  const tooLow = units > 0 && units < MIN_CHECK_UNITS
  const tooMuch = units > usdtUnits
  const lowTrx = !!cost && numberToUnits(wallet.balances.TRX) < cost.totalSun
  const amountOk = units >= MIN_CHECK_UNITS && !tooMuch
  const canCreate = amountOk && !!cost && !lowTrx && accepted

  const amountError = tooMuch
    ? t('social.checks.tooMuch', { defaultValue: 'You have {{amount}}', amount: f.usdt(wallet.balances.USDT) })
    : tooLow
      ? t('social.checks.tooLow', 'A check is at least 1 USDT')
      : undefined

  const isNative = useMainButton(step === 'amount'
    ? {
        text: t('social.common.continue', 'Continue'),
        enabled: amountOk,
        onClick: () => {
          setAccepted(false)
          setStep('review')
        },
      }
    : {
        text: t('social.checks.createFor', { defaultValue: 'Create check for {{amount}}', amount: f.usdt(parsed) }),
        enabled: canCreate,
        onClick: () => void createCheck(units),
      })

  if (step === 'amount') {
    return (
      <div className="social-ink flex w-full flex-1 flex-col gap-4 [&>*]:shrink-0">
        <PageIntro className="!pb-0 pt-2" illustration="check" title={t('social.checks.newTitle', 'New check')} />
        <AmountField
          testId="check-amount"
          autoFocus
          label={t('social.checks.amountLabel', 'Check amount')}
          value={amount}
          onChange={setAmount}
          error={amountError}
          hint={t('social.checks.available', { defaultValue: 'Available {{amount}}', amount: f.usdt(wallet.balances.USDT) })}
          presets={[
            ...['5', '10', '25'].filter(v => amountTextToUnits(v) <= usdtUnits).map(v => ({ label: v, value: v })),
            ...(usdtUnits >= MIN_CHECK_UNITS ? [{ label: t('social.checks.max', 'Max'), value: balancePresetText(wallet.balances.USDT) }] : []),
          ]}
        />
        <Caption level="1" Component="p" className="px-8 pt-4 text-center text-ds-text-secondary">
          {t('social.checks.amountHint', 'Anyone you send the link to can claim it into their own Gasless wallet.')}
        </Caption>
        <div className="mt-auto">
          {!isNative && (
            <Button mode="filled" size="l" stretched disabled={!amountOk} onClick={() => setStep('review')}>
              {t('social.common.continue', 'Continue')}
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-5 pt-2 [&>*]:shrink-0" data-testid="check-review">
      {/* Walt amount card: the amount stays at the top and in the consent line, so it is on screen when the box is ticked. */}
      <div className="flex flex-col items-center px-4 text-center">
        <Illustration name="check" size={72} className="mb-3" />
        <Subheadline level="1" Component="p" className="text-ds-text-secondary">{t('social.checks.reviewTitle', 'Check for')}</Subheadline>
        <Tappable
          Component="button"
          type="button"
          className="min-h-11 rounded-input px-2 outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
          aria-label={t('social.checks.editAmount', 'Change the amount')}
          onClick={() => setStep('amount')}
        >
          <AmountDisplay size="s" value={f.num(parsed)} unit="USDT" />
        </Tappable>
      </div>

      <InfoRows
        rows={[
          {
            key: 'fees',
            label: t('social.checks.fees', 'Network fees'),
            value: cost ? t('social.checks.feesValue', { defaultValue: 'about {{trx}}', trx: f.trx(cost.total) }) : fee.isError ? '—' : <Skeleton className="h-5 w-20" />,
          },
          { key: 'trx', label: t('social.checks.yourTrx', 'Your TRX'), value: <span className={cn(lowTrx && 'text-ds-danger')}>{f.trx(wallet.balances.TRX)}</span> },
        ]}
        footer={t('social.checks.feesFooter', 'Paid now in TRX, including your friend’s claim. Unused TRX comes back with Reclaim.')}
      />
      {fee.isError && (
        <ErrorState
          title={t('social.checks.feeFailed', 'Could not load the network fee')}
          error={getErrorInfo(fee.error)}
          actions={<Button mode="bezeled" size="m" onClick={() => fee.refetch()}>{t('social.common.retry', 'Try again')}</Button>}
        />
      )}
      {lowTrx && cost && (
        <div>
          <InlineStatus
            tone="danger"
            title={t('social.checks.lowTrx', 'Not enough TRX for the fees')}
            action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)}>{t('social.pay.getTrx', 'Get TRX')}</Button>}
          >
            {t('social.checks.lowTrxText', { defaultValue: 'You need about {{need}}.', need: f.trx(cost.total) })}
          </InlineStatus>
        </div>
      )}

      {/* The warnings come first; the consent is its own card under them, right above the CTA. */}
      <CheckWarnings />
      <Section>
        <Cell
          Component="label"
          multiline
          data-testid="check-accept"
          before={(
            <Checkbox
              checked={accepted}
              onChange={(e) => {
                hapticSelection()
                setAccepted(e.target.checked)
              }}
            />
          )}
        >
          {t('social.checks.acceptAmount', { defaultValue: 'I understand that anyone with the link can take {{amount}}', amount: f.usdt(parsed) })}
        </Cell>
      </Section>

      <div className="mt-auto">
        {!isNative && (
          <Button mode="filled" size="l" stretched disabled={!canCreate} onClick={() => void createCheck(units)}>
            {t('social.checks.create', 'Create check')}
          </Button>
        )}
      </div>
    </div>
  )
}

const STEPS: CheckStep[] = ['save', 'activate', 'fund']

function CheckProgress({ flow }: { flow: Extract<CheckFlow, { phase: 'working' }> }) {
  const { t } = useTranslation()
  const f = useNumberFormat()
  const current = STEPS.indexOf(flow.step)
  useMainButton({ text: t('social.checks.creating', 'Creating the check…'), onClick: () => {}, loading: true })

  const label: Record<CheckStep, string> = {
    save: t('social.checks.stepSave', 'Save the check key in Telegram'),
    activate: t('social.checks.stepActivate', 'Add TRX for the network fees'),
    fund: t('social.checks.stepFund', { defaultValue: 'Move {{amount}} into the check', amount: f.usdt(flow.amount) }),
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-6 pt-2" data-testid="check-working">
      <PageIntro
        illustration="check"
        title={t('social.checks.progressTitle', 'Creating your check')}
        lead={t('social.checks.progressLead', 'About a minute. Keep the app open.')}
      />
      <Section>
        <Steps steps={STEPS.map(st => label[st])} current={current} />
      </Section>
      <Caption level="1" Component="p" className="px-4 text-center text-ds-text-secondary">
        {t('social.checks.progressNote', 'The key is saved before any money moves, so an interrupted check can always be reclaimed.')}
      </Caption>
    </div>
  )
}

function CreatedCheck({ flow }: { flow: Extract<CheckFlow, { phase: 'created' }> }) {
  const { t } = useTranslation()
  const f = useNumberFormat()
  const reset = useCheckFlowStore(s => s.set)
  const { copy, isCopied } = useCopyToClipboard()
  const { snack, show } = useSnack()
  const [qr, setQr] = useState(false)

  useEffect(() => {
    hapticNotify(flow.pending ? 'warning' : 'success')
  }, [flow.pending])

  const send = () => shareURL(flow.link, t('social.checks.shareText', { defaultValue: 'Here is {{amount}} for you. Open the link to claim it in Gasless. Do not forward it.', amount: f.usdt(flow.amount) }))
  const isNative = useMainButton(flow.pending ? null : { text: t('social.checks.share', 'Send privately'), onClick: send })
  const finish = () => {
    reset({ phase: 'idle' })
    navigate(ROUTES.CHECKS, { replace: true })
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-4 pt-2 [&>*]:shrink-0" data-testid="check-created" data-sentry-block>
      <Headline weight="1" Component="h1" className="text-center text-ds-text" aria-live="polite">{t('social.checks.createdTitle', 'Check created')}</Headline>
      <m.article
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING.pop}
        className="relative overflow-hidden rounded-hero bg-ds-surface text-ds-text"
      >
        <div className="flex flex-col items-center gap-1 bg-ds-accent-tint px-5 pb-5 pt-6 text-center">
          <Illustration name="check" size={64} className="!bg-ds-surface" />
          <Subheadline level="1" weight="2" Component="p" className="mt-2 text-ds-text">{t('social.checks.cardLabel', 'Gasless check')}</Subheadline>
          <Amount>{f.usdt(flow.amount)}</Amount>
          <Caption level="1" Component="p" className="text-ds-text">{t('social.checks.cardHint', 'Claim it into any Gasless wallet')}</Caption>
        </div>
        <div aria-hidden className="relative h-4">
          <span className="absolute -left-2 top-0 size-4 rounded-full bg-ds-bg" />
          <span className="absolute -right-2 top-0 size-4 rounded-full bg-ds-bg" />
          <span className="absolute inset-x-4 top-1/2 border-t border-dashed border-ds-separator" />
        </div>
        <div className="flex flex-col items-center gap-3 px-5 pb-5 pt-3">
          <AnimatePresence initial={false}>
            {qr && (
              <m.div key="qr" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }} transition={SPRING.layout} className="social-qr">
                <QRCode value={flow.link} size={168} aria-label={t('social.checks.qrLabel', 'QR code of the check link')} />
              </m.div>
            )}
          </AnimatePresence>
          <div className="flex w-full items-center gap-2">
            <Button
              mode="bezeled"
              size="l"
              stretched
              before={isCopied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
              onClick={() => {
                void copy(flow.link, 2500)
                hapticNotify('success')
                show(t('social.checks.copied', 'Check link copied'), { description: t('social.checks.copiedHint', 'Paste it in a private chat with one person.') })
              }}
            >
              {isCopied ? t('social.checks.copied', 'Check link copied') : t('social.checks.copy', 'Copy link')}
            </Button>
            <IconButton
              mode="bezeled"
              size="l"
              className="!size-[50px] shrink-0"
              aria-expanded={qr}
              aria-label={qr ? t('social.request.hideQr', 'Hide QR code') : t('social.request.showQr', 'Show QR code')}
              onClick={() => {
                hapticSelection()
                setQr(v => !v)
              }}
            >
              <QrCode className="size-6" />
            </IconButton>
          </div>
        </div>
      </m.article>

      {flow.pending
        ? (
            <InlineStatus tone="warning" title={t('social.checks.pendingTitle', 'The USDT may still be on its way')}>
              {t('social.checks.pending', 'Do not share the link yet. Open “Your checks” in a minute to see if the check holds the USDT.')}
            </InlineStatus>
          )
        : (
            <InlineStatus tone="warning" title={t('social.checks.linkIsMoneyTitle', 'This link is the money')}>
              {t('social.checks.linkIsMoney', 'Send it to one person in a private chat. Whoever claims it first gets it.')}
            </InlineStatus>
          )}

      <div className="mt-auto flex flex-col gap-2">
        {!isNative && !flow.pending && (
          <Button mode="filled" size="l" stretched onClick={send}>{t('social.checks.share', 'Send privately')}</Button>
        )}
        <Button mode="plain" size="l" stretched onClick={finish}>{t('social.checks.toList', 'Go to your checks')}</Button>
      </div>
      {snack}
    </div>
  )
}

function CheckFailed({ flow }: { flow: Extract<CheckFlow, { phase: 'error' }> }) {
  const { t } = useTranslation()
  const reset = useCheckFlowStore(s => s.set)
  useEffect(() => {
    hapticNotify('error')
  }, [])
  const toList = () => {
    reset({ phase: 'idle' })
    navigate(ROUTES.CHECKS, { replace: true })
  }
  // Before the key was saved nothing moved; after it, TRX may sit in the check and Reclaim returns it.
  const moneyMoved = flow.step === 'activate' || flow.step === 'fund'
  const retry = () => reset({ phase: 'idle' })
  const isNative = useMainButton(moneyMoved
    ? { text: t('social.checks.toList', 'Go to your checks'), onClick: toList }
    : { text: t('social.common.retry', 'Try again'), onClick: retry })
  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-4 pt-2">
      <ErrorState
        className="w-full"
        title={t('social.checks.failed', 'The check was not created')}
        description={flow.message}
      >
        <Subheadline level="1" Component="p" className="text-ds-text-secondary">
          {moneyMoved
            ? t('social.checks.failedReclaim', 'Your check key is saved. Open “Your checks” and tap Reclaim to get back any TRX or USDT it holds.')
            : t('social.checks.failedNothing', 'No money left your wallet.')}
        </Subheadline>
      </ErrorState>
      <div className="mt-auto">
        {!isNative && (
          <Button mode="filled" size="l" stretched onClick={moneyMoved ? toList : retry}>
            {moneyMoved ? t('social.checks.toList', 'Go to your checks') : t('social.common.retry', 'Try again')}
          </Button>
        )}
      </div>
    </div>
  )
}
