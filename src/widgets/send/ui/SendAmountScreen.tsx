import type { SendTransfer } from '@/features/wallet-actions/transfer'
import type { KeypadKey } from '@/shared/ui/keypad'
import { applyKey, decimalSeparator, formatAmountInput } from '@/features/wallet-actions/transfer'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Keypad } from '@/shared/ui/keypad'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Caption, Cell, LargeTitle, Link, Section, Text } from '@telegram-apps/telegram-ui'
import { CirclePlus } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import { useState } from 'react'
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
  // Paint the number red only when the number is the problem (not for a missing TRX fee).
  const amountWrong = danger && !!issue?.amountAtFault
  const unitPrice = s.token === 'USDT' ? s.usdPrice : s.usdPerTrx
  const usd = unitPrice !== undefined && s.amountUnits > 0
    ? formatUsd((s.amountUnits / 1e6) * unitPrice, lng)
    : undefined
  // Never an instruction: at zero the line still informs (Walt "1 GRAM ≈ 38.49 UAH").
  const rate = unitPrice !== undefined
    ? t('send.rate', { defaultValue: '1 {{token}} ≈ {{price}}', token: s.token, price: formatUsd(unitPrice, lng) })
    : undefined
  const conversion = danger ? issue.text : usd ? `≈ ${usd}` : rate
  // The fix is always one tap away when there is nothing to send.
  const emptyBalance = s.balance <= 0
  const fix = issue?.fix ?? (emptyBalance
    ? amountIssueMessage({ kind: 'insufficient', token: s.token }, t, s.setMax).fix
    : undefined)
  const hasRecipient = !!s.address && !s.recipientIssue
  const size = heroSize(display.length + s.token.length)
  const chars = Array.from(display)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Free space split evenly above, between and below the amount and the chip (Walt ref-08 rhythm). */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-evenly pb-2">
        <div className="flex flex-col items-center">
          <m.div
            key={shake}
            animate={shake && !reduced ? { x: [0, -8, 8, -8, 8, -4, 0] } : { x: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="flex max-w-full items-baseline justify-center px-2"
          >
            <LargeTitle
              Component="output"
              weight="1"
              aria-live="polite"
              aria-label={t('send.amountLabel', { defaultValue: 'Amount: {{amount}} {{token}}', amount: display, token: s.token })}
              className={cn(
                'tabular flex min-w-0 items-center truncate transition-colors duration-100',
                size.digits,
                amountWrong ? 'text-ds-danger' : 'text-ds-text',
              )}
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

          {/* One reserved slot: the conversion, or the problem in its place (nothing reflows). */}
          <Text
            Component="div"
            role={danger ? 'alert' : undefined}
            className={cn('tabular flex min-h-[22px] items-center text-center', danger ? 'text-ds-danger' : 'text-ds-text-secondary')}
          >
            {conversion ?? ''}
          </Text>
          <Caption level="1" Component="div" className="tabular flex min-h-11 items-center gap-1 text-ds-text-secondary">
            <span>{`${t('send.available', 'Available')} ${formatBalance(s.balance, lng)} ${s.token}`}</span>
            <span aria-hidden>·</span>
            <Link
              role="button"
              tabIndex={0}
              aria-pressed={s.draft.isMax}
              className="inline-flex min-h-11 items-center px-1"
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
          </Caption>
          {fix && (
            <Button mode="plain" size="s" className="min-h-11" before={<CirclePlus className="size-[18px]" strokeWidth={1.8} aria-hidden />} onClick={fix.onClick}>
              {fix.label}
            </Button>
          )}
        </div>

        <div className="flex w-full flex-col items-center gap-2">
          {hasRecipient && (
            <Section className="w-full">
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
            onClick={cta.onClick}
            className="!rounded-full"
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
          style={{ paddingBottom: 'max(calc(var(--ds-safe-bottom) + 6px), 24px)' }}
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
      transition={reduced ? undefined : { duration: 1, times: [0, 0.5, 0.5, 1], repeat: Infinity, ease: 'linear' }}
    />
  )
}
