import type { ReactNode } from 'react'
import NumberFlow from '@number-flow/react'
import { Caption, LargeTitle, Spinner, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { Check, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SPRING } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'

export type ResultTone = 'pending' | 'success' | 'warning' | 'danger'

/** Walt status screens: a 120 pt sticker. */
const HERO_STICKER = 120

/** Approved sticker set (spec 011): the "sent" sticker only once the chain confirms. */
function ToneSticker({ tone, exchange }: { tone: ResultTone, exchange?: boolean }) {
  switch (tone) {
    case 'pending':
      return <Sticker name={exchange ? STICKER_FOR.exchangeInProgress : STICKER_FOR.sending} size={HERO_STICKER} />
    case 'success':
      return <Sticker name={exchange ? STICKER_FOR.exchangeDone : STICKER_FOR.sent} size={HERO_STICKER} loop="once" />
    case 'warning':
      return <Sticker name={STICKER_FOR.outcomeUnknown} size={HERO_STICKER} />
    case 'danger':
      return <Sticker name={STICKER_FOR.sendFailed} size={HERO_STICKER} />
  }
}

/** "25.5 USDT" -> digits and ticker, so the ticker can be quieter than the digits. */
function splitAmount(amount: string) {
  const i = amount.lastIndexOf(' ')
  return i > 0 ? { digits: amount.slice(0, i), unit: amount.slice(i + 1) } : { digits: amount, unit: '' }
}

/** The amount as a number (for the roll), from the hero's display string; undefined when it is not one. */
function amountNumber(digits: string, locale: string): number | undefined {
  const group = new Intl.NumberFormat(locale).format(11111).replace(/1/g, '').charAt(0)
  const decimal = new Intl.NumberFormat(locale).format(1.1).replace(/1/g, '').charAt(0)
  const plain = digits.split(group || '\u0000').join('').replace(/\s/g, '').replace(decimal, '.')
  const n = Number(plain)
  return plain !== '' && Number.isFinite(n) ? n : undefined
}

/**
 * The amount (34 pt) with a quieter ticker. On success it rolls up from 0 with
 * NumberFlow (the success moment, with the sticker pop); otherwise it stands still.
 */
function HeroAmount({ amount, roll }: { amount: string, roll: boolean }) {
  const { i18n } = useTranslation()
  const parts = splitAmount(amount)
  const value = amountNumber(parts.digits, i18n.language)
  const [rolled, setRolled] = useState(!roll)
  useEffect(() => {
    if (!roll)
      return setRolled(true)
    setRolled(false)
    const id = setTimeout(() => setRolled(true), 120)
    return () => clearTimeout(id)
  }, [roll])
  return (
    <LargeTitle Component="p" weight="1" className="tabular mt-1 !text-amount-m text-ds-text" data-testid="result-amount">
      {value === undefined
        ? parts.digits
        : (
            <NumberFlow
              value={rolled ? value : 0}
              locales={i18n.language}
              format={{ maximumFractionDigits: 6 }}
              spinTiming={{ duration: 700, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }}
            />
          )}
      {parts.unit && <span className="ml-1.5 !text-amount-unit-s text-ds-text-tertiary">{parts.unit}</span>}
    </LargeTitle>
  )
}

/**
 * Result hero with one fixed geometry for every state (Walt modals keep the
 * title at a fixed y; only the art changes). A 120 pt sticker at the top (the
 * owner-approved Telegram set; it pops in on success, the keep-list check pop), the status title (Title 2, always there), the amount (34 pt), one line
 * of detail. Changing state swaps the icon in place: nothing below it moves.
 * Used by the in-progress screen and the result page, so the hand-over from
 * "Sending…" to "Sent" is the same pixels.
 */
export function ResultHero({ tone, title, amount, detail, children, live, exchange, className }: {
  tone: ResultTone
  /** An exchange: the exchange stickers (hourglass, then the check). */
  exchange?: boolean
  title: string
  /** "25.5 USDT"; omitted for flows without a summary. */
  amount?: string
  /** One line under the amount ("to Alice · TSeJ…NQZK"). */
  detail?: ReactNode
  /** Small print under the detail. */
  children?: ReactNode
  live?: boolean
  className?: string
}) {
  return (
    <div
      className={cn('flex w-full flex-col items-center text-center', className)}
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live={live ? 'polite' : undefined}
    >
      <span className="relative flex size-[120px] items-center justify-center">
        <AnimatePresence initial={false} mode="popLayout">
          {/* KEEP M6: the success sticker pops (spring 0.6 -> 1), only once the chain confirmed; other states crossfade. */}
          <m.span
            key={tone}
            className="absolute inset-0 flex items-center justify-center"
            data-testid={tone === 'success' ? 'result-pop' : undefined}
            initial={tone === 'success' ? { opacity: 0, scale: 0.6 } : { opacity: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={tone === 'success' ? { ...SPRING.pop, opacity: { duration: 0.12 } } : { duration: 0.2, ease: 'linear' }}
          >
            <ToneSticker tone={tone} exchange={exchange} />
          </m.span>
        </AnimatePresence>
      </span>
      <Title level="2" weight="2" Component="h1" className="mt-4 !text-title2 text-ds-text">{title}</Title>
      {amount && <HeroAmount amount={amount} roll={tone === 'success'} />}
      {detail && <Subheadline level="1" Component="div" className="tabular mt-2 max-w-[300px] text-ds-text-secondary">{detail}</Subheadline>}
      {children && <div className="mt-2 flex flex-col items-center gap-1">{children}</div>}
    </div>
  )
}

export interface ResultStep {
  label: string
  note?: ReactNode
  state: 'done' | 'current' | 'pending' | 'error'
}

function StepIcon({ state }: { state: ResultStep['state'] }) {
  switch (state) {
    case 'done':
      return (
        <span className="flex size-5 items-center justify-center rounded-full bg-ds-accent text-ds-on-accent">
          <Check className="size-3" strokeWidth={3.2} aria-hidden />
        </span>
      )
    case 'error':
      return (
        <span className="flex size-5 items-center justify-center rounded-full bg-ds-danger text-ds-on-accent">
          <X className="size-3" strokeWidth={3.2} aria-hidden />
        </span>
      )
    case 'current':
      return <Spinner size="s" className="!size-5 text-ds-accent" />
    default:
      return <span className="size-5 rounded-full border-[1.5px] border-solid border-ds-text-tertiary/60" />
  }
}

/**
 * A vertical stepper (Walt-light, iOS status list): a 20 pt status icon (check,
 * spinner, empty ring, or a red cross), a 2 pt line joining the icons, the label
 * at 15 pt with its note as a 13 pt secondary line under it, 52 pt per row.
 * Done = accent, waiting = grey, so "Confirmed on TRON" never looks done early.
 */
export function ResultSteps({ steps, label }: { steps: ResultStep[], label?: string }) {
  return (
    // A section_bg card (r20), not a bare list on the page.
    <ol aria-label={label} className="m-0 flex w-full list-none flex-col rounded-card bg-tg-section px-4 pb-1 pt-4" data-testid="result-steps">
      {steps.map((step, i) => {
        const last = i === steps.length - 1
        return (
          <li key={step.label} className="relative flex min-h-[52px] gap-3" aria-current={step.state === 'current' ? 'step' : undefined}>
            {!last && (
              <span
                aria-hidden
                className={cn(
                  'absolute left-[9px] top-[24px] h-[calc(100%-28px)] w-0.5 rounded-full transition-colors duration-200',
                  step.state === 'done' && steps[i + 1]?.state !== 'pending' ? 'bg-ds-accent' : 'bg-ds-separator',
                )}
              />
            )}
            <span className="flex size-5 shrink-0 items-center justify-center">
              <StepIcon state={step.state} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col text-left">
              <Subheadline level="2" className={cn('leading-5', step.state === 'pending' ? 'text-ds-text-secondary' : 'text-ds-text')}>
                {step.label}
              </Subheadline>
              {step.note && <Caption level="1" className="text-ds-text-secondary">{step.note}</Caption>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
