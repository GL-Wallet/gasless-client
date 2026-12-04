import type { SendTransfer } from '@/features/wallet-actions/transfer'
import type { KeypadKey } from '@/shared/ui/keypad'
import { applyKey, decimalSeparator, formatAmountInput } from '@/features/wallet-actions/transfer'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Keypad } from '@/shared/ui/keypad'
import { formatUsd } from '@/widgets/wallet-home'
import { SegmentedControl } from '@telegram-apps/telegram-ui'
import { ChevronRight } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FeeLine } from './FeeRow'
import { amountIssueMessage } from './issues'
import { RecipientIdentity } from './RecipientIdentity'

const TOKENS = ['USDT', 'TRX'] as const

/** Hero size steps down as the number grows, so 1 234 567.89 USDT still fits 360 px. */
function heroSize(chars: number) {
  if (chars <= 6)
    return 'text-[56px] leading-[64px]'
  if (chars <= 9)
    return 'text-[46px] leading-[64px]'
  if (chars <= 12)
    return 'text-[38px] leading-[64px]'
  return 'text-[30px] leading-[64px]'
}

function formatBalance(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)
}

/**
 * Step 1, amount first (Telegram Wallet, ref-08/ref-10): the number is the
 * hero, the token switch above it, the balance with Max under it, the fee
 * line before Continue, and our own keypad (no OS keyboard jump).
 * The inline issue replaces the ≈ $ line and carries its fix link.
 */
export function SendAmountScreen({ s, onEditRecipient }: { s: SendTransfer, onEditRecipient: () => void }) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const reduced = useReducedMotion()
  const [shake, setShake] = useState(0)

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
  const usd = s.usdPrice !== undefined && s.amountUnits > 0
    ? formatUsd((s.amountUnits / 1e6) * s.usdPrice, lng)
    : undefined
  const hasRecipient = !!s.address && !s.recipientIssue

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SegmentedControl className="!h-auto !flex-none !bg-ds-fill" role="tablist" aria-label={t('send.token', 'Token')}>
        {TOKENS.map(tk => (
          <SegmentedControl.Item
            key={tk}
            selected={s.token === tk}
            aria-selected={s.token === tk}
            className="!min-h-11"
            onClick={() => {
              if (tk === s.token)
                return
              hapticSelection()
              s.setToken(tk)
            }}
          >
            {tk}
          </SegmentedControl.Item>
        ))}
      </SegmentedControl>

      <div className="flex min-h-[132px] flex-1 flex-col items-center justify-center">
        <m.div
          key={shake}
          animate={shake && !reduced ? { x: [0, -10, 9, -6, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
          className="flex max-w-full items-baseline justify-center px-2"
        >
          <output
            aria-live="polite"
            aria-label={t('send.amountLabel', { defaultValue: 'Amount: {{amount}} {{token}}', amount: display, token: s.token })}
            className={cn(
              'tabular min-w-0 truncate font-semibold tracking-[-0.02em] transition-colors duration-100',
              heroSize(display.length + s.token.length),
              isEmpty ? 'text-ds-text-tertiary' : danger ? 'text-ds-danger' : 'text-ds-text',
            )}
          >
            {display}
          </output>
          <Caret reduced={!!reduced} />
          <span
            aria-hidden
            className={cn('ml-1.5 shrink-0 font-semibold tracking-[-0.01em] text-ds-text-tertiary', display.length + s.token.length > 9 ? 'text-[28px]' : 'text-[34px]')}
          >
            {s.token}
          </span>
        </m.div>

        <p
          className={cn(
            'tabular flex min-h-6 items-center text-center text-subhead',
            danger ? 'text-ds-danger' : 'text-ds-text-secondary',
          )}
          role={danger ? 'alert' : undefined}
        >
          {danger ? issue.text : usd ? `≈ ${usd}` : (issue?.text ?? '')}
        </p>
        <div className="flex min-h-11 items-center">
          {issue?.fix && (
            <button
              type="button"
              onClick={issue.fix.onClick}
              className="inline-flex min-h-11 items-center gap-0.5 rounded-full px-3 text-subhead font-medium text-ds-link-strong outline-none active:opacity-60 focus-visible:ring-2 focus-visible:ring-ds-accent"
            >
              {issue.fix.label}
              <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 pb-3">
        {hasRecipient && (
          <button
            type="button"
            onClick={onEditRecipient}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-ds-surface px-3 py-2 text-left outline-none active:opacity-70 focus-visible:ring-2 focus-visible:ring-ds-accent"
            aria-label={t('send.changeRecipient', 'Change recipient')}
          >
            <RecipientIdentity address={s.address} label={s.draft.label} username={s.draft.username} />
            <span className="shrink-0 text-subhead text-ds-link-strong">{t('send.change', 'Change')}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            hapticSelection()
            s.setMax()
          }}
          className={cn(
            'tabular inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-subhead outline-none active:opacity-70 focus-visible:ring-2 focus-visible:ring-ds-accent',
            s.draft.isMax ? 'bg-ds-accent-tint text-ds-link-strong' : 'bg-ds-fill text-ds-text',
          )}
          aria-pressed={s.draft.isMax}
        >
          <span>
            <span className={s.draft.isMax ? '' : 'text-ds-text-secondary'}>{t('send.available', 'Available')}</span>
            {' '}
            {formatBalance(s.balance, lng)}
            {' '}
            {s.token}
          </span>
          <span className="font-semibold text-ds-link-strong">{t('send.max', 'Max')}</span>
        </button>
        <FeeLine fee={s.fee} usdPerTrx={s.usdPerTrx} />
      </div>

      <Keypad
        onKey={onKey}
        decimal={decimalSeparator(lng)}
        captureKeyboard
        label={t('send.keypad', 'Amount keypad')}
        backspaceLabel={t('send.delete', 'Delete')}
      />
    </div>
  )
}

/** Text caret after the number (Wallet pattern). Steady under reduced motion. */
function Caret({ reduced }: { reduced: boolean }) {
  return (
    <m.span
      aria-hidden
      className="mx-0.5 inline-block h-[0.8em] w-[3px] self-center rounded-full bg-ds-accent"
      animate={reduced ? { opacity: 1 } : { opacity: [1, 1, 0, 0] }}
      transition={reduced ? undefined : { duration: 1.06, times: [0, 0.5, 0.5, 1], repeat: Infinity, ease: 'linear' }}
    />
  )
}
