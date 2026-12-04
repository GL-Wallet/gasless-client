import type { SendTransfer } from '@/features/wallet-actions/transfer'
import type { KeypadKey } from '@/shared/ui/keypad'
import { applyKey, decimalSeparator, formatAmountInput } from '@/features/wallet-actions/transfer'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Keypad } from '@/shared/ui/keypad'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Cell, LargeTitle, Link, Section, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { CirclePlus } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeeLine } from './FeeRow'
import { amountIssueMessage } from './issues'
import { RecipientIdentity } from './RecipientIdentity'
import { TokenPicker } from './TokenPicker'

/** Type steps down as the number grows, so 1 234 567.89 USDT still fits 360 px. */
function heroSize(chars: number) {
  if (chars <= 9)
    return { digits: '!text-amount', unit: '!text-amount-unit' }
  if (chars <= 12)
    return { digits: '!text-amount-m', unit: '!text-amount-unit-s' }
  return { digits: '!text-amount-s', unit: '!text-amount-unit-s' }
}

function formatBalance(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)
}

export interface AmountCta {
  text: string
  onClick: () => void
  enabled: boolean
  /** Spinner inside the CTA while the next step loads (Walt ref-24). */
  loading?: boolean
}

/**
 * Step 1, amount first (Telegram Wallet, ref-08/ref-10). Top to bottom: the
 * amount block centred in the free space (number, conversion, balance with Max,
 * fix link), the asset chip and fee caption, the CTA right above the keypad,
 * and the keypad panel pinned to the bottom edge like the iOS keyboard.
 */
export function SendAmountScreen({ s, onEditRecipient, cta }: { s: SendTransfer, onEditRecipient: () => void, cta?: AmountCta }) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const reduced = useReducedMotion()
  const [shake, setShake] = useState(0)
  // The keypad slides away before the asset sheet comes up (Walt: 150 ms), and back after.
  const [keypadAway, setKeypadAway] = useState(false)

  const onKey = (key: KeypadKey) => {
    const { value, rejected } = applyKey(s.amountText, key)
    if (rejected) {
      setShake(n => n + 1)
      return false
    }
    s.setAmount(value)
    return true
  }

  const display = formatAmountInput(s.amountText, lng)
  const isEmpty = !s.amountText
  const issue = s.amountIssue ? amountIssueMessage(s.amountIssue, t, s.setMax) : undefined
  const danger = issue?.tone === 'danger'
  const amountWrong = danger && !!issue?.amountAtFault
  const unitPrice = s.token === 'USDT' ? s.usdPrice : s.usdPerTrx
  const usd = unitPrice !== undefined && s.amountUnits > 0
    ? formatUsd((s.amountUnits / 1e6) * unitPrice, lng)
    : undefined
  // At zero the line still informs (Walt "1 GRAM ≈ 38.49 UAH"), so the block never reflows.
  const rate = unitPrice !== undefined
    ? t('send.rate', { defaultValue: '1 {{token}} ≈ {{price}}', token: s.token, price: formatUsd(unitPrice, lng) })
    : undefined
  // Over the balance with something to send: the useful fix is Max, not Receive.
  const overBalance = s.amountIssue?.kind === 'insufficient' && s.amountIssue.token === s.token && s.balance > 0
  const emptyBalance = s.balance <= 0
  const fix = overBalance
    ? { label: t('send.fix.useMax', { defaultValue: 'Use max {{amount}} {{token}}', amount: formatBalance(s.balance, lng), token: s.token }), onClick: s.setMax }
    : issue?.fix ?? (emptyBalance
      ? amountIssueMessage({ kind: 'insufficient', token: s.token }, t, s.setMax).fix
      : undefined)
  const hasRecipient = !!s.address && !s.recipientIssue
  const size = heroSize(display.length + s.token.length)
  const chars = Array.from(display)

  // The moment it goes over the balance: shake the number (6 pt, 3 cycles, 300 ms)
  // and play the error haptic once (the keypad already played the tap).
  const prevWrong = useRef(false)
  useEffect(() => {
    if (amountWrong && !prevWrong.current) {
      setShake(n => n + 1)
      hapticNotify('error')
    }
    prevWrong.current = amountWrong
  }, [amountWrong])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The amount block sits a little below the centre of the free space (Walt ref-08:
          its optical centre at ~57 %); the asset chip and fee anchor 24 pt above the CTA. */}
      <div className="flex min-h-0 flex-1 flex-col items-center">
        <div className="min-h-2 flex-[3]" />
        <m.div
          key={shake}
          animate={shake && !reduced ? { x: [0, -6, 6, -6, 6, -6, 0] } : { x: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="flex max-w-full items-baseline justify-center px-2"
        >
          {/* The digits keep the label colour even when the amount is too big:
              only the one-line reason under it is red (Walt). */}
          <LargeTitle
            Component="output"
            weight="1"
            aria-live="polite"
            aria-label={t('send.amountLabel', { defaultValue: 'Amount: {{amount}} {{token}}', amount: display, token: s.token })}
            className={cn('tabular flex min-w-0 items-center truncate text-ds-text', size.digits)}
          >
            {isEmpty && <Caret reduced={!!reduced} />}
            {chars.map((ch, i) => (
              <m.span
              // eslint-disable-next-line react/no-array-index-key -- position is the identity of a typed character
                key={`${i}-${ch}`}
                initial={isEmpty || reduced ? false : { y: '0.22em', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                className="inline-block"
              >
                {ch}
              </m.span>
            ))}
            {!isEmpty && <Caret reduced={!!reduced} />}
          </LargeTitle>
          <LargeTitle Component="span" weight="1" aria-hidden className={cn('ml-2 shrink-0 text-ds-text-tertiary', size.unit)}>
            {s.token}
          </LargeTitle>
        </m.div>

        {/* Line 1, always filled: the reason in red, else the conversion (rate at zero). */}
        <div className="-mt-1 flex h-[22px] items-center" role={danger ? 'alert' : undefined}>
          {danger
            ? <Subheadline level="1" className="text-center text-ds-danger">{issue.text}</Subheadline>
            : <Subheadline level="1" className="tabular text-center text-ds-text-secondary">{usd ? `≈ ${usd}` : rate ?? ''}</Subheadline>}
        </div>
        {/* Line 2, 4 pt under it: the fix as a plain accent link, else the balance with Max. */}
        <div className="mt-1 flex h-7 items-center">
          {fix && (danger || emptyBalance)
            ? (
                <Button
                  mode="plain"
                  size="s"
                  // 28 pt visible, 44 pt hit area.
                  className="relative !min-h-7 !px-1 !py-0 after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']"
                  before={<CirclePlus className="size-4" strokeWidth={2} aria-hidden />}
                  onClick={fix.onClick}
                >
                  <Subheadline level="2" weight="3" Component="span">{fix.label}</Subheadline>
                </Button>
              )
            : (
                <Subheadline level="1" Component="div" className="tabular flex items-center gap-1 text-ds-text-secondary">
                  <span>{`${t('send.available', 'Available')} ${formatBalance(s.balance, lng)} ${s.token}`}</span>
                  <span aria-hidden>·</span>
                  <Link
                    role="button"
                    tabIndex={0}
                    aria-pressed={s.draft.isMax}
                    className="relative inline-flex items-center px-1 after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-['']"
                    onClick={() => {
                      hapticSelection()
                      s.setMax()
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        s.setMax()
                      }
                    }}
                  >
                    {t('send.max', 'Max')}
                  </Link>
                </Subheadline>
              )}
        </div>
        <div className="min-h-4 flex-1" />

        {hasRecipient && (
          <Section className="mb-4 w-full">
            <Cell
              Component="button"
              type="button"
              className="w-full text-left"
              onClick={onEditRecipient}
              aria-label={t('send.changeRecipient', 'Change recipient')}
              after={<Text className="text-ds-link">{t('send.change', 'Change')}</Text>}
            >
              <RecipientIdentity address={s.address} label={s.draft.label} username={s.draft.username} />
            </Cell>
          </Section>
        )}
        <div className="flex flex-col items-center gap-2 pb-6">
          <TokenPicker s={s} onBeforeOpen={() => setKeypadAway(true)} onAfterClose={() => setKeypadAway(false)} />
          <FeeLine fee={s.fee} usdPerTrx={s.usdPerTrx} />
        </div>
      </div>

      {cta && (
        <div className="px-2 pb-2">
          <Button
            data-send-cta
            mode={cta.enabled ? 'filled' : 'gray'}
            size="l"
            stretched
            disabled={!cta.enabled}
            loading={cta.loading}
            onClick={cta.onClick}
            // Disabled is one flat neutral fill with a hint label (Walt), not a dimmed accent.
            className={cn('!rounded-full', !cta.enabled && '!bg-ds-fill-solid !opacity-100 [&_*]:!text-ds-text-tertiary')}
          >
            {cta.text}
          </Button>
        </div>
      )}

      <m.div
        // Full-bleed, into the layout's bottom padding and the safe area (iOS keyboard).
        className="-mx-4"
        style={{ marginBottom: 'calc(-24px - var(--ds-safe-bottom))' }}
        initial={false}
        animate={keypadAway ? { y: '100%', opacity: 0 } : { y: 0, opacity: 1 }}
        transition={reduced ? { duration: 0 } : { duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
      >
        <Keypad
          onKey={onKey}
          decimal={decimalSeparator(lng)}
          captureKeyboard={!keypadAway}
          label={t('send.keypad', 'Amount keypad')}
          backspaceLabel={t('send.delete', 'Delete')}
          // The home indicator inset of the iOS keyboard (34 pt), or the real safe area when larger.
          style={{ paddingBottom: 'max(var(--ds-safe-bottom), 34px)' }}
        />
      </m.div>
    </div>
  )
}

/** Full-height 2 pt text caret in the accent (Walt ref-08). Steady under reduced motion. */
function Caret({ reduced }: { reduced: boolean }) {
  return (
    <m.span
      aria-hidden
      className="mx-[3px] inline-block h-[1.05em] w-[2px] shrink-0 rounded-full bg-ds-accent"
      animate={reduced ? { opacity: 1 } : { opacity: [1, 1, 0, 0] }}
      transition={reduced ? undefined : { duration: 1, times: [0, 0.6, 0.6, 1], repeat: Infinity, ease: 'linear' }}
    />
  )
}
