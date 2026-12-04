import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { getErrorInfo } from '@/shared/lib/api-error'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { formatAmount } from '@/shared/ui/amount'
import { ErrorState } from '@/shared/ui/error-state'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Button, Caption, Cell, Chip, Modal, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowUpDown } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { z } from 'zod'

import { numberToUnits } from '../../transfer/model/amount'
import { useExchange } from '../model/useExchange'

/**
 * Exchange (spec 006): "You pay" / "You get" with a swap-direction button, a
 * quote, then a confirm sheet. Only USDT -> TRX exists today; a new pair is one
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
  const isNativeButton = useMainButton(confirmOpen
    ? { text: t('exchange.button.confirm', { defaultValue: 'Exchange {{amount}} {{token}}', amount: fmt(confirmed ?? 0, 6), token: direction.from }), onClick: handleSign, loading: isSigning }
    : { text: t('exchange.button.continue', 'Continue'), onClick: submit, enabled: !!info })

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

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      className="flex w-full flex-col gap-5 [&>*]:shrink-0"
    >
      <Title level="2" weight="1" Component="h1" className="text-center text-ds-text">{t('exchange.titleGeneral', 'Exchange')}</Title>

      <div className="relative isolate flex flex-col gap-1">
        {/* You pay */}
        <div className={cn('rounded-2xl bg-ds-surface p-4 focus-within:ring-2 focus-within:ring-ds-accent', error && 'ring-1 ring-ds-danger')}>
          <Caption level="1" Component="div" className="flex items-center justify-between text-ds-text-secondary">
            <label htmlFor={inputId}>{t('exchange.youPay', 'You pay')}</label>
            <span className="flex items-center gap-2">
              <span className="tabular-nums">{t('exchange.balanceValue', { defaultValue: 'Balance {{amount}}', amount: `${fmt(balance)} ${direction.from}` })}</span>
              <button type="button" onClick={setMax} className="-my-2 min-h-11 min-w-11 rounded-full px-2 font-semibold text-ds-link outline-none focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-60">
                {t('exchange.max', 'Max')}
              </button>
            </span>
          </Caption>
          <div className="mt-1 flex items-center gap-3">
            <input
              id={inputId}
              {...form.register('amount', {
                setValueAs: (v: string | number) => (typeof v === 'string' ? v.replace(/,/g, '.').trim() : v),
              })}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              aria-invalid={!!error}
              aria-describedby={error ? `${inputId}-error` : undefined}
              className="h-11 min-w-0 flex-1 bg-transparent text-[34px] font-semibold leading-[41px] tabular-nums text-ds-text outline-none placeholder:text-ds-text-tertiary"
            />
            <TokenPill token={direction.from} />
          </div>
          {/* Walt: a quiet hint under the amount. Fiat value once typed, else the minimum. */}
          <Caption level="1" Component="p" className="mt-1 tabular-nums text-ds-text-secondary">
            {amount > 0 && direction.from === 'USDT'
              ? `≈ $${fmt(amount, 2)}`
              : info && t('exchange.minHint', { defaultValue: 'Minimum {{amount}} {{token}}', amount: fmt(info.minAmount), token: direction.from })}
          </Caption>
        </div>

        {/* Swap direction: interactive only when a second pair exists. */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[1] flex -translate-y-1/2 justify-center">
          {DIRECTIONS.length > 1
            ? (
                <button
                  type="button"
                  onClick={swap}
                  aria-label={t('exchange.swap', 'Swap direction')}
                  className="pointer-events-auto flex size-11 items-center justify-center rounded-full border-4 border-ds-bg bg-ds-surface text-ds-text active:scale-95"
                >
                  <ArrowUpDown className="size-5" />
                </button>
              )
            : (
                <span aria-hidden className="flex size-11 items-center justify-center rounded-full border-4 border-ds-bg bg-ds-surface text-ds-text-secondary">
                  <ArrowDown className="size-5" />
                </span>
              )}
        </div>

        {/* You get */}
        <div className="rounded-2xl bg-ds-surface p-4">
          <Caption level="1" Component="div" className="flex items-center justify-between text-ds-text-secondary">
            <span>{t('exchange.youGet', 'You get')}</span>
            <span className="tabular-nums">
              {t('exchange.balanceValue', { defaultValue: 'Balance {{amount}}', amount: `${fmt(wallet.balances[direction.to as keyof typeof wallet.balances] ?? 0)} ${direction.to}` })}
            </span>
          </Caption>
          <div className="mt-1 flex items-center gap-3">
            <output className={cn('min-w-0 flex-1 truncate text-[34px] font-semibold leading-[41px] tabular-nums', receive ? 'text-ds-text' : 'text-ds-text-tertiary')}>
              {receive ? `≈ ${fmt(receive, 2)}` : '0'}
            </output>
            <TokenPill token={direction.to} />
          </div>
        </div>
      </div>

      {error && (
        <Caption level="1" Component="p" id={`${inputId}-error`} role="alert" className="-mt-2 px-4 text-ds-danger">
          {t(error, { value: info?.minAmount, token: direction.from })}
        </Caption>
      )}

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
        : (
            <Section>
              <QuoteRow label={t('exchange.state.rate')} value={info && t('exchange.state.rateValue', { rate: fmt(info.rate) })} />
              <QuoteRow label={t('exchange.quote.fee', 'Service fee')} value={info && `${fmt(info.fee)} ${direction.from}`} />
              <QuoteRow label={t('exchange.quote.network', 'Network fee')} value={t('exchange.quote.networkIncluded', 'Included')} />
            </Section>
          )}

      {!isNativeButton && (
        <Button type="submit" mode="filled" size="l" stretched disabled={!info}>
          {t('exchange.button.continue', 'Continue')}
        </Button>
      )}

      <Modal
        className="!bg-ds-bg"
        open={confirmOpen}
        onOpenChange={open => !isSigning && setConfirmOpen(open)}
        header={<ModalHeader>{t('exchange.confirm.title', 'Confirm exchange')}</ModalHeader>}
      >
        <div className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2">
          <div className="flex flex-col items-center gap-1 py-2 text-center">
            <Title level="2" weight="1" className="inline-flex items-center gap-2 tabular-nums text-ds-text">
              <Avatar size={28} src={ICONS[direction.from]} alt="" />
              {`${fmt(confirmed ?? 0, 6)} ${direction.from}`}
            </Title>
            <ArrowDown aria-hidden className="size-5 text-ds-text-secondary" />
            <Title level="2" weight="1" className="inline-flex items-center gap-2 tabular-nums text-ds-text">
              <Avatar size={28} src={ICONS[direction.to]} alt="" />
              {`≈ ${fmt(info && (confirmed ?? 0) > info.fee ? ((confirmed ?? 0) - info.fee) * info.rate : 0, 2)} ${direction.to}`}
            </Title>
          </div>
          <Section>
            <QuoteRow label={t('exchange.state.rate')} value={info && t('exchange.state.rateValue', { rate: fmt(info.rate) })} />
            <QuoteRow label={t('exchange.quote.fee', 'Service fee')} value={info && `${fmt(info.fee)} ${direction.from}`} />
            <QuoteRow label={t('exchange.quote.network', 'Network fee')} value={t('exchange.quote.networkIncluded', 'Included')} />
            <QuoteRow label={t('exchange.confirm.network', 'Network')} value="TRON (TRC‑20)" />
            <QuoteRow label={t('exchange.confirm.total', 'You pay')} value={`${fmt(confirmed ?? 0, 6)} ${direction.from}`} />
            <Cell multiline subhead={t('exchange.confirm.toWallet', 'To this wallet')}>
              <Subheadline level="1" className="text-ds-text">{wallet.name}</Subheadline>
              <Caption level="1" className="block font-mono text-ds-text-secondary">{`${wallet.address.slice(0, 6)}…${wallet.address.slice(-6)}`}</Caption>
            </Cell>
          </Section>
          <Caption level="1" Component="p" className="px-4 text-ds-text-secondary">
            {t('exchange.confirm.note', 'The final TRX amount can differ slightly if the rate moves before the exchange settles.')}
          </Caption>
          {!isNativeButton && (
            <Button mode="filled" size="l" stretched loading={isSigning} onClick={handleSign}>
              {t('exchange.button.confirm', { defaultValue: 'Exchange {{amount}} {{token}}', amount: fmt(confirmed ?? 0, 6), token: direction.from })}
            </Button>
          )}
        </div>
      </Modal>
    </form>
  )
}

function TokenPill({ token }: { token: Token }) {
  return (
    <Chip mode="mono" Component="span" className="shrink-0 !rounded-full" before={<Avatar size={28} src={ICONS[token]} alt="" />}>
      <Text weight="2">{token}</Text>
    </Chip>
  )
}

function QuoteRow({ label, value }: { label: string, value: string | false | undefined }) {
  return (
    <Cell after={value ? <span className="tabular-nums text-ds-text">{value}</span> : <Skeleton className="h-5 w-20" />}>
      <span className="text-ds-text-secondary">{label}</span>
    </Cell>
  )
}
