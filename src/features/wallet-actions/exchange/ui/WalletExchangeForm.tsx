import type { ExchangeToken } from '../model/amount-input'
import type { KeypadKey } from '@/shared/ui/keypad'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Button, Caption, Tappable, Text, Title } from '@telegram-apps/telegram-ui'
import { Info } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateBack } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { formatAmount } from '@/shared/ui/amount'
import { AmountChips } from '@/shared/ui/amount-chips'
import { ErrorState } from '@/shared/ui/error-state'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Keypad, KEYPAD_DOCK_STYLE, KEYPAD_SAFE_PADDING, KEYPAD_SCREEN_HEIGHT, keypadHiddenByDefault } from '@/shared/ui/keypad'
import { SheetTitle } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { ActionPill, AmountDisplay, InsetSection, KeyValueCell, SwapAmountDisplay, SwapAmountOutput, SwapAsideAction, SwapDivider, SwapField } from '@/shared/ui/walt'

import { decimalSeparator, formatAmountInput, numberToUnits, toUnits, unitsToAmount } from '../../transfer/model/amount'
import { exchangeKey, exchangePaste } from '../model/amount-input'
import { useExchange } from '../model/useExchange'

/**
 * Exchange (spec 006): Walt pattern 9 (ref-23/24): two section-colour cards, "You pay" and
 * "You receive", with a glass swap circle on the seam, the rate as a hint in the receive
 * card, the "Review order" pill, and the shared amount keypad at the bottom. The amount
 * uses the Send keypad model (digits and one separator only; letters, typed or pasted,
 * never reach the screen). Only USDT -> TRX exists today; a new pair is one entry in
 * DIRECTIONS once the backend supports it. Signing stays in useExchange.
 */
type Token = ExchangeToken
interface Direction { from: Token, to: Token }

const DIRECTIONS: Direction[] = [{ from: 'USDT', to: 'TRX' }]

const ICONS: Record<Token, string> = { USDT: '/icons/usdt.png', TRX: '/icons/tron.png' }

/** Sized to the visible webview like the Send keypad screen: it never scrolls. */

/** Preset from `?from=&to=` (exchangePath), if that pair is supported. */
function usePresetDirection(): number {
  const query = new URLSearchParams(useSearch())
  const index = DIRECTIONS.findIndex(d => d.from === query.get('from') && d.to === query.get('to'))
  return Math.max(index, 0)
}

/** Preset amount from `?amount=` (a plain decimal, up to 6 places), else empty. */
function usePresetAmount(): string {
  const raw = new URLSearchParams(useSearch()).get('amount') ?? ''
  return /^\d{1,9}(?:\.\d{1,6})?$/.test(raw) && Number(raw) > 0 ? raw : ''
}

export function WalletExchangeForm() {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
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
  // The canonical amount ("12.5"): changed only by keypad keys, Max, or a valid paste.
  const presetAmount = usePresetAmount()
  const [amountText, setAmountText] = useState(presetAmount)
  // Max and a swap roll the number (NumberFlow) instead of retyping it; a key ends the roll.
  const [payRoll, setPayRoll] = useState<number>()
  // "Minimum 5 USDT" is a hint until Review is tapped; after that it is the error.
  const [reviewTried, setReviewTried] = useState(false)

  const { exchange } = useExchange()
  const wallet = useWallet()

  // Rate and fee load when the screen opens; a failure shows ErrorState with Retry.
  const exchangeInfoQuery = useQuery({
    queryKey: ['exchange-info'],
    queryFn: () => api.exchangeInfo(),
    retry: 1,
  })
  const info = exchangeInfoQuery.data

  const balance = wallet.balances[direction.from as keyof typeof wallet.balances] ?? 0
  const amountUnits = amountText ? toUnits(amountText) : 0
  const amount = amountUnits / 1e6
  const receive = info && amount - info.fee > 0 ? (amount - info.fee) * info.rate : 0
  const fmt = (value: number, max = 4) => formatAmount(value, max)
  // Integer base units: 0.1 + 0.2 style float drift must not pass or block an amount.
  const over = amountUnits > numberToUnits(balance)
  const belowMin = !!info && amountUnits > 0 && amountUnits < numberToUnits(info.minAmount)
  // Walt: "Review order" stays grey until the amount is something we can exchange.
  const canReview = !!info && amountUnits > 0 && !over

  const handleContinue = () => {
    if (!info || amountUnits <= 0)
      return
    if (over) {
      hapticNotify('error')
      return
    }
    if (belowMin) {
      setReviewTried(true)
      hapticNotify('error')
      return
    }
    setConfirmed(amount)
    setConfirmOpen(true)
  }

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

  // The confirm sheet carries its own "Exchange 20 USDT" pill (FloatingSheet actions). The
  // form's "Review order" pill sits right above the keypad, like the Send amount step.

  const onKey = (key: KeypadKey) => {
    const { value, rejected } = exchangeKey(amountText, key, direction.from)
    if (rejected)
      return false
    setPayRoll(undefined)
    setReviewTried(false)
    setAmountText(value)
    return true
  }

  // Desktop paste (Cmd/Ctrl+V): only a real amount lands; text is refused with the error haptic.
  const keypadLive = !confirmOpen && !rateOpen
  // Telegram Desktop/macOS/Web: no on-screen pad, the physical keyboard types.
  const padHidden = keypadHiddenByDefault()
  useEffect(() => {
    if (!keypadLive)
      return
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]'))
        return
      const value = exchangePaste(e.clipboardData?.getData('text') ?? '', direction.from)
      e.preventDefault()
      if (value === null) {
        hapticNotify('error')
        return
      }
      setPayRoll(undefined)
      setReviewTried(false)
      setAmountText(value)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [keypadLive, direction.from])

  // The ↕ always answers a tap (it turns); with one pair it says which way works today.
  const swap = () => {
    if (DIRECTIONS.length < 2) {
      toast(t('exchange.swapSoon', 'Only USDT → TRX for now'))
      return
    }
    setDirectionIndex(i => (i + 1) % DIRECTIONS.length)
    setPayRoll(undefined)
    setAmountText('')
  }

  const setMax = () => {
    hapticSelection()
    const max = unitsToAmount(numberToUnits(balance))
    setPayRoll(Number(max))
    setReviewTried(false)
    setAmountText(max === '0' ? '' : max)
  }

  const payError = over
    ? t('exchange.error.insufficientFunds', 'Insufficient funds.')
    : belowMin && reviewTried && info
      ? t('exchange.error.minimum', { defaultValue: 'The minimum is {{value}} {{token}}.', value: info.minAmount, token: direction.from })
      : null
  const rateText = info && t('exchange.state.rateValue', { rate: fmt(info.rate) })
  const minHint = info && t('exchange.minHint', { defaultValue: 'Minimum {{amount}} {{token}}', amount: fmt(info.minAmount), token: direction.from })
  const paySub = payError
    ? <span role="alert">{payError}</span>
    : amount > 0 && !belowMin && direction.from === 'USDT'
      ? `≈ $${fmt(amount, 2)}`
      : padHidden && !amountText
        ? <span data-type-hint>{t('keypad.typeAmount', 'Type the amount')}</span>
        : minHint

  return (
    <div data-keypad-screen className="flex w-full flex-col" style={{ height: KEYPAD_SCREEN_HEIGHT }}>
      <Title level="2" weight="1" Component="h1" className="sr-only">{t('exchange.titleGeneral', 'Exchange')}</Title>

      {/* The content takes the space above the CTA and the docked keypad; it scrolls on short screens. */}
      <div className="-mx-4 flex min-h-0 flex-1 flex-col overflow-y-auto px-4 [scrollbar-width:none]">
        <div className="flex shrink-0 flex-col pt-1">
          <SwapField
            icon={ICONS[direction.from]}
            label={t('exchange.youPay', 'You pay')}
            error={!!payError}
            aside={(
              <>
                <SwapAsideAction onClick={setMax}>{t('exchange.max', 'Max')}</SwapAsideAction>
                <span aria-hidden className="px-1">·</span>
                {`${fmt(balance)} ${direction.from}`}
              </>
            )}
            unit={direction.from}
            sub={paySub}
          >
            <SwapAmountDisplay
              text={formatAmountInput(amountText, lng)}
              roll={payRoll}
              caret={padHidden}
              label={`${t('exchange.youPay', 'You pay')}: ${amountText || '0'} ${direction.from}`}
            />
          </SwapField>

          <SwapDivider label={t('exchange.swap', 'Swap direction')} onSwap={swap} />

          <SwapField
            icon={ICONS[direction.to]}
            label={t('exchange.youReceive', 'You receive')}
            aside={`${fmt(wallet.balances[direction.to as keyof typeof wallet.balances] ?? 0)} ${direction.to}`}
            unit={direction.to}
            sub={info && t('exchange.afterFee', { defaultValue: 'After the {{fee}} {{token}} service fee', fee: fmt(info.fee), token: direction.from })}
          >
            <SwapAmountOutput value={receive ? fmt(receive, 2) : '0'} numeric={receive ? Number(receive.toFixed(2)) : 0} approx={!!receive} muted={!receive} />
          </SwapField>

          {/* The rate, a 13 pt hint under the cards (tap: how it is calculated). */}
          <div data-rate-row className="flex min-h-9 items-center justify-center pt-1">
            {exchangeInfoQuery.isError
              ? null
              : rateText
                ? (
                    <Tappable Component="button" type="button" data-testid="exchange-rate" onClick={() => setRateOpen(true)} className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-ds-text-secondary">
                      <Caption level="1" className="tabular text-ds-text-secondary">{rateText}</Caption>
                      <Info aria-hidden className="size-3.5" />
                    </Tappable>
                  )
                : <Skeleton className="h-4 w-36" />}
          </div>
        </div>

        <div className="flex-1" />

        {exchangeInfoQuery.isError && (
          <ErrorState
            title={t('exchange.state.errorTitle')}
            description={t('exchange.state.errorDescriptionGeneral', 'You can\'t exchange until they load. Check your connection and try again.')}
            error={getErrorInfo(exchangeInfoQuery.error)}
            actions={(
              <Button type="button" mode="bezeled" size="m" className="!rounded-full" onClick={() => exchangeInfoQuery.refetch()}>
                {t('exchange.state.retry')}
              </Button>
            )}
          />
        )}
      </div>

      <div className="shrink-0 px-2 pb-2 pt-2">
        <AmountChips
          limit={balance}
          locale={lng}
          label={t('send.quickAmounts', 'Quick amounts')}
          maxLabel={t('exchange.max', 'Max')}
          onPick={(v) => {
            setPayRoll(v)
            setReviewTried(false)
            setAmountText(String(v))
          }}
          onMax={setMax}
        />
        <Button
          data-testid="exchange-review"
          mode={canReview ? 'filled' : 'gray'}
          size="l"
          stretched
          disabled={!canReview}
          loading={exchangeInfoQuery.isLoading && amountUnits > 0}
          onClick={handleContinue}
          className={cn('!rounded-full', !canReview && '!bg-ds-fill-solid !opacity-100 [&_*]:!text-ds-text-tertiary')}
        >
          {t('exchange.button.review', 'Review order')}
        </Button>
      </div>

      <div data-keypad-dock style={padHidden ? undefined : KEYPAD_DOCK_STYLE}>
        <Keypad
          onKey={onKey}
          decimal={decimalSeparator(lng)}
          captureKeyboard={keypadLive}
          onEnter={() => canReview && handleContinue()}
          onEscape={() => navigateBack()}
          label={t('send.keypad', 'Amount keypad')}
          backspaceLabel={t('send.delete', 'Delete')}
          style={KEYPAD_SAFE_PADDING}
        />
      </div>

      <FloatingSheet
        className="!bg-ds-bg"
        open={rateOpen}
        onOpenChange={setRateOpen}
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
      </FloatingSheet>

      <FloatingSheet
        className="!bg-ds-bg"
        open={confirmOpen}
        onOpenChange={open => !isSigning && setConfirmOpen(open)}
        title={t('exchange.confirm.title', 'Confirm exchange')}
        actions={{ primary: { label: t('exchange.button.confirm', { defaultValue: 'Exchange {{amount}} {{token}}', amount: fmt(confirmed ?? 0, 6), token: direction.from }), onClick: () => void handleSign(), loading: isSigning, haptic: 'medium' } }}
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
        </div>
      </FloatingSheet>
    </div>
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
