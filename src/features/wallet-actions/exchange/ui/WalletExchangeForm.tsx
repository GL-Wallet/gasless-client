import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { getErrorInfo } from '@/shared/lib/api-error'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { formatAmount } from '@/shared/ui/amount'
import { ErrorState } from '@/shared/ui/error-state'
import { ModalCloseHeader, ModalHeader, SheetTitle } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { ActionPill, AmountDisplay, InsetSection, KeyValueCell, SwapAmountInput, SwapAmountOutput, SwapAsideAction, SwapDivider, SwapField } from '@/shared/ui/walt'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Button, Caption, Modal, Tappable, Text, Title } from '@telegram-apps/telegram-ui'
import { Info } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { z } from 'zod'

import { numberToUnits } from '../../transfer/model/amount'
import { useExchange } from '../model/useExchange'

/**
 * Exchange (spec 006): Walt pattern 9: "You pay" / "You receive" halves with a swap button on the
 * divider, a tappable rate line (opens the rate sheet, ref-19), then "Review order". Only USDT -> TRX exists today; a new pair is one
 * entry in DIRECTIONS once the backend supports it (the swap button turns
 * interactive when there is more than one). Signing stays in useExchange.
 */
type Token = 'USDT' | 'TRX'
interface Direction { from: Token, to: Token }

const DIRECTIONS: Direction[] = [{ from: 'USDT', to: 'TRX' }]

const ICONS: Record<Token, string> = { USDT: '/icons/usdt.png', TRX: '/icons/tron.png' }

const formSchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: 'exchange.error.amountMustBePositive' })
    .positive({ message: 'exchange.error.amountMustBePositive' })
    .refine(v => Number.isFinite(v) && /^\d+(?:\.\d{1,6})?$/.test(String(v)), { message: 'exchange.error.decimals' }),
})

type FormFields = z.infer<typeof formSchema>

/** Preset from `?from=&to=` (exchangePath), if that pair is supported. */
function usePresetDirection(): number {
  const query = new URLSearchParams(useSearch())
  const index = DIRECTIONS.findIndex(d => d.from === query.get('from') && d.to === query.get('to'))
  return Math.max(index, 0)
}

export function WalletExchangeForm() {
  const { t } = useTranslation()
  const [directionIndex, setDirectionIndex] = useState(usePresetDirection())
  const direction = DIRECTIONS[directionIndex]
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [rateOpen, setRateOpen] = useState(false)
  const [isSigning, setIsSigning] = useState(false)
  // The amount validated by Continue. The confirm sheet shows it and signing uses
  // it, so an edit while the sheet is open cannot change what gets signed.
  const [confirmed, setConfirmed] = useState<number | null>(null)
  // Synchronous guard: two native taps can arrive before isSigning re-renders.
  const signingRef = useRef(false)
  const inputId = useId()

  const { exchange } = useExchange()
  const wallet = useWallet()

  const form = useForm<FormFields>({
    resolver: zodResolver(formSchema),
    mode: 'onTouched',
    defaultValues: { amount: '' as unknown as number },
  })

  // Rate and fee load when the screen opens; a failure shows ErrorState with Retry.
  const exchangeInfoQuery = useQuery({
    queryKey: ['exchange-info'],
    queryFn: () => api.exchangeInfo(),
    retry: 1,
  })
  const info = exchangeInfoQuery.data

  const balance = wallet.balances[direction.from as keyof typeof wallet.balances] ?? 0
  const amount = Number(form.watch('amount')) || 0
  const receive = info && amount - info.fee > 0 ? (amount - info.fee) * info.rate : 0
  const error = form.formState.errors.amount?.message
  const fmt = (value: number, max = 4) => formatAmount(value, max)
  const over = numberToUnits(amount) > numberToUnits(balance)
  const belowMin = !!info && amount > 0 && numberToUnits(amount) < numberToUnits(info.minAmount)
  // Walt: "Review order" stays grey until the amount is something we can exchange.
  // Continue still re-checks everything (handleContinue) before the sheet opens.
  const canReview = !!info && amount > 0 && !over && !belowMin

  const handleContinue = (values: FormFields) => {
    if (!info)
      return
    // Integer base units: 0.1 + 0.2 style float drift must not pass or block an amount.
    if (numberToUnits(values.amount) > numberToUnits(balance)) {
      form.setError('amount', { type: 'manual', message: t('exchange.error.insufficientBalance', { token: direction.from }) })
      hapticNotify('error')
      return
    }
    if (numberToUnits(values.amount) < numberToUnits(info.minAmount)) {
      form.setError('amount', { type: 'manual', message: t('exchange.error.minimum', { defaultValue: 'The minimum is {{value}} {{token}}.', value: info.minAmount, token: direction.from }) })
      hapticNotify('error')
      return
    }
    form.clearErrors('amount')
    setConfirmed(values.amount)
    setConfirmOpen(true)
  }

  const submit = () => form.handleSubmit(handleContinue, () => hapticNotify('error'))()

  const handleSign = async () => {
    const value = confirmed
    if (signingRef.current || !info || value === null || !Number.isFinite(value) || numberToUnits(value) < numberToUnits(info.minAmount) || numberToUnits(value) > numberToUnits(balance))
      return
    signingRef.current = true
    setIsSigning(true)
    try {
      await exchange(value)
    }
    finally {
      signingRef.current = false
      setIsSigning(false)
    }
  }

  // Native MainButton: "Continue" on the form; "Exchange 20 USDT" in the confirm
  // sheet (the relabel starts the 700 ms cooldown in useMainButton).
  // Hidden while the rate sheet is open: the sheet has its own "Got it".
  const isNativeButton = useMainButton(rateOpen
    ? null
    : confirmOpen
      ? { text: t('exchange.button.confirm', { defaultValue: 'Exchange {{amount}} {{token}}', amount: fmt(confirmed ?? 0, 6), token: direction.from }), onClick: handleSign, loading: isSigning }
      : { text: t('exchange.button.review', 'Review order'), onClick: submit, enabled: canReview, loading: exchangeInfoQuery.isLoading && amount > 0 })

  const swap = () => {
    if (DIRECTIONS.length < 2)
      return
    hapticSelection()
    setDirectionIndex(i => (i + 1) % DIRECTIONS.length)
    form.reset({ amount: '' as unknown as number })
  }

  const setMax = () => {
    hapticSelection()
    form.setValue('amount', balance, { shouldValidate: true, shouldDirty: true })
  }

  const payDisplay = String(form.watch('amount') ?? '')
  const payError = error ? t(error, { value: info?.minAmount, token: direction.from }) : over ? t('exchange.error.insufficientFunds', 'Insufficient funds.') : null
  const rateText = info && t('exchange.state.rateValue', { rate: fmt(info.rate) })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="flex min-h-[calc(var(--tg-viewport-stable-height,100dvh)-48px)] w-full flex-col"
    >
      <Title level="2" weight="1" Component="h1" className="sr-only">{t('exchange.titleGeneral', 'Exchange')}</Title>

      <div className="-mx-4">
        <SwapField
          icon={ICONS[direction.from]}
          label={t('exchange.youPay', 'You pay')}
          labelFor={inputId}
          error={!!payError}
          aside={(
            <>
              <SwapAsideAction onClick={setMax}>{t('exchange.max', 'Max')}</SwapAsideAction>
              <span aria-hidden className="px-1">·</span>
              {`${fmt(balance)} ${direction.from}`}
            </>
          )}
          unit={direction.from}
          sub={payError
            ? <span id={`${inputId}-error`} role="alert">{payError}</span>
            : amount > 0 && !belowMin && direction.from === 'USDT'
              ? `≈ $${fmt(amount, 2)}`
              : info && t('exchange.minHint', { defaultValue: 'Minimum {{amount}} {{token}}', amount: fmt(info.minAmount), token: direction.from })}
        >
          <SwapAmountInput
            id={inputId}
            display={payDisplay}
            {...form.register('amount', {
              setValueAs: (v: string | number) => (typeof v === 'string' ? v.replace(/,/g, '.').trim() : v),
            })}
            inputMode="decimal"
            // Walt opens the screen with the keypad up on "You pay".
            autoFocus
            autoComplete="off"
            placeholder="0"
            aria-invalid={!!payError}
            aria-describedby={payError ? `${inputId}-error` : undefined}
          />
        </SwapField>

        {/* Swap direction: interactive only when a second pair exists. */}
        <SwapDivider label={t('exchange.swap', 'Swap direction')} onSwap={DIRECTIONS.length > 1 ? swap : undefined} />

        <SwapField
          icon={ICONS[direction.to]}
          label={t('exchange.youReceive', 'You receive')}
          aside={`${fmt(wallet.balances[direction.to as keyof typeof wallet.balances] ?? 0)} ${direction.to}`}
          unit={direction.to}
          sub={info && t('exchange.afterFee', { defaultValue: 'After the {{fee}} {{token}} service fee', fee: fmt(info.fee), token: direction.from })}
        >
          <SwapAmountOutput value={receive ? fmt(receive, 2) : '0'} approx={!!receive} muted={!receive} />
        </SwapField>
      </div>

      <div className="mt-auto flex flex-col items-center gap-4 pt-6">
        {exchangeInfoQuery.isError
          ? (
              <ErrorState
                title={t('exchange.state.errorTitle')}
                description={t('exchange.state.errorDescriptionGeneral', 'You can\'t exchange until they load. Check your connection and try again.')}
                error={getErrorInfo(exchangeInfoQuery.error)}
                actions={(
                  <Button type="button" mode="bezeled" size="m" onClick={() => exchangeInfoQuery.refetch()}>
                    {t('exchange.state.retry')}
                  </Button>
                )}
              />
            )
          : rateText
            ? (
                <Tappable Component="button" type="button" data-testid="exchange-rate" onClick={() => setRateOpen(true)} className="walt-rate-line inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2">
                  {rateText}
                  <Info aria-hidden className="size-4" />
                </Tappable>
              )
            : <Skeleton className="h-5 w-40" />}

        {!isNativeButton && (
          <Button type="submit" mode="filled" size="l" stretched disabled={!canReview}>
            {t('exchange.button.review', 'Review order')}
          </Button>
        )}
      </div>

      <Modal
        className="!bg-ds-bg"
        open={rateOpen}
        onOpenChange={setRateOpen}
        header={<ModalCloseHeader />}
      >
        <div className="flex flex-col items-center px-4 pb-[calc(var(--ds-safe-bottom)+16px)] text-center">
          <TokenPair from={direction.from} to={direction.to} size={64} />
          <SheetTitle className="walt-sheet-title mt-5">{t('exchange.rateSheet.title', 'How the rate is calculated')}</SheetTitle>
          <Text className="mt-3 text-ds-text">
            {t('exchange.rateSheet.body', 'The service fee comes off the amount you pay, and the rest is converted at the current rate. The network fee is included. The rate can move slightly before the exchange settles.')}
          </Text>
          <InsetSection className="mt-6 w-full text-left">
            <KeyValueCell label={t('exchange.state.rate')} value={rateText} />
            <KeyValueCell label={t('exchange.quote.fee', 'Service fee')} value={info && `${fmt(info.fee)} ${direction.from}`} />
            <KeyValueCell label={t('exchange.quote.network', 'Network fee')} value={t('exchange.quote.networkIncluded', 'Included')} />
            <KeyValueCell label={t('exchange.rateSheet.minimum', 'Minimum')} value={info && `${fmt(info.minAmount)} ${direction.from}`} />
          </InsetSection>
          <ActionPill type="button" className="mt-6" onClick={() => setRateOpen(false)}>{t('exchange.rateSheet.ok', 'Got it')}</ActionPill>
        </div>
      </Modal>

      <Modal
        className="!bg-ds-bg"
        open={confirmOpen}
        onOpenChange={open => !isSigning && setConfirmOpen(open)}
        header={<ModalHeader>{t('exchange.confirm.title', 'Confirm exchange')}</ModalHeader>}
      >
        <div className="flex flex-col px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2">
          <div className="flex flex-col items-center gap-3 pb-6 text-center">
            <TokenPair from={direction.from} to={direction.to} />
            <AmountDisplay
              size="r"
              value={`≈ ${fmt(info && (confirmed ?? 0) > info.fee ? ((confirmed ?? 0) - info.fee) * info.rate : 0, 2)}`}
              unit={direction.to}
              sub={t('exchange.confirm.forAmount', { defaultValue: 'for {{amount}} {{token}}', amount: fmt(confirmed ?? 0, 6), token: direction.from })}
            />
          </div>
          {/* Walt review: the price in one group, where it goes in another. */}
          <InsetSection>
            <KeyValueCell label={t('exchange.confirm.total', 'You pay')} value={`${fmt(confirmed ?? 0, 6)} ${direction.from}`} />
            <KeyValueCell label={t('exchange.state.rate')} value={rateText} />
            <KeyValueCell label={t('exchange.quote.fee', 'Service fee')} value={info && `${fmt(info.fee)} ${direction.from}`} />
            <KeyValueCell label={t('exchange.quote.network', 'Network fee')} value={t('exchange.quote.networkIncluded', 'Included')} />
          </InsetSection>
          <InsetSection className="mt-6">
            <KeyValueCell label={t('exchange.confirm.network', 'Network')} value="TRON (TRC‑20)" />
            <KeyValueCell label={t('exchange.confirm.toWallet', 'To this wallet')} value={`${wallet.name} · ${wallet.address.slice(0, 4)}…${wallet.address.slice(-4)}`} />
          </InsetSection>
          <Caption level="1" Component="p" className="mt-3 px-4 text-ds-text-secondary">
            {t('exchange.confirm.note', 'The final TRX amount can differ slightly if the rate moves before the exchange settles.')}
          </Caption>
          {!isNativeButton && (
            <Button className="mt-4" mode="filled" size="l" stretched loading={isSigning} onClick={handleSign}>
              {t('exchange.button.confirm', { defaultValue: 'Exchange {{amount}} {{token}}', amount: fmt(confirmed ?? 0, 6), token: direction.from })}
            </Button>
          )}
        </div>
      </Modal>
    </form>
  )
}

/** Walt ref-19: the two token icons, the second overlapping the first. */
function TokenPair({ from, to, size = 48 }: { from: Token, to: Token, size?: 48 | 64 }) {
  return (
    <span aria-hidden className="flex">
      {/* TGUI has no 64 avatar: the 96 one, sized down. */}
      <Avatar size={size === 64 ? 96 : 48} src={ICONS[from]} alt="" className={size === 64 ? '!size-16' : undefined} />
      <Avatar size={size === 64 ? 96 : 48} src={ICONS[to]} alt="" className={size === 64 ? '-ml-4 !size-16 ring-2 ring-ds-bg' : '-ml-3 ring-2 ring-ds-bg'} />
    </span>
  )
}
