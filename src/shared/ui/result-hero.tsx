import type { ReactNode } from 'react'
import type { StickerName } from './illustrations/sticker-registry'
import { isFlagOn } from '@/shared/config/flags'
import { cn } from '@/shared/lib/utils'
import { Caption, LargeTitle, Spinner, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { Check, TriangleAlert, X } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { Sticker } from './illustrations/Sticker'
import { STICKER_FOR } from './illustrations/sticker-registry'

export type ResultTone = 'pending' | 'success' | 'warning' | 'danger'

const TINTS: Record<ResultTone, string> = {
  pending: 'bg-ds-fill-strong text-ds-text-secondary',
  success: 'bg-ds-success-bg text-ds-success',
  warning: 'bg-ds-warning-bg text-ds-warning',
  danger: 'bg-ds-danger-bg text-ds-danger',
}

/** Animated art per state (Walt uses animated art on every result). Failed keeps the plain icon. */
const STICKER: Partial<Record<ResultTone, StickerName>> = {
  pending: STICKER_FOR.sending,
  success: STICKER_FOR.sent,
  warning: STICKER_FOR.unsure,
}

/** The art box: one size for every state, so nothing under it moves (Walt stickers: 120 pt). */
const ART = 120

function ToneIcon({ tone }: { tone: ResultTone }) {
  switch (tone) {
    case 'pending':
      return <Spinner size="m" />
    case 'success':
      return <Check className="size-10" strokeWidth={2.6} aria-hidden />
    case 'warning':
      return <TriangleAlert className="size-9" strokeWidth={2.2} aria-hidden />
    case 'danger':
      return <X className="size-10" strokeWidth={2.6} aria-hidden />
  }
}

function Art({ tone }: { tone: ResultTone }) {
  const sticker = isFlagOn('stickers') ? STICKER[tone] : undefined
  if (sticker)
    return <Sticker name={sticker} size={ART} loop="once" />
  return (
    <span className={cn('flex size-[72px] items-center justify-center rounded-full', TINTS[tone])}>
      <ToneIcon tone={tone} />
    </span>
  )
}

/** "25.5 USDT" -> digits and ticker, so the ticker can be quieter than the digits. */
function splitAmount(amount: string) {
  const i = amount.lastIndexOf(' ')
  return i > 0 ? { digits: amount.slice(0, i), unit: amount.slice(i + 1) } : { digits: amount, unit: '' }
}

/**
 * Result hero with one fixed geometry for every state (Walt keeps the hero at a
 * fixed y; only the art changes): a 120 pt art box (the sticker plays once, or a
 * tinted 72 pt icon), the status as a 22 pt title, the amount as the only big
 * number (40 pt digits, the ticker at 0.65x in secondary grey, as on the amount
 * screens), then one 15 pt "to TSeJ…NQZK" line. A state change cross-fades the
 * art in place (200 ms). Used by the in-progress screen and the result page, so
 * the hand-over from "Sending…" to "Sent" is the same pixels.
 */
export function ResultHero({ tone, title, amount, detail, children, live, className }: {
  tone: ResultTone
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
  const reduced = useReducedMotion()
  const parts = amount ? splitAmount(amount) : undefined
  return (
    <div
      className={cn('flex w-full flex-col items-center text-center', className)}
      role={tone === 'danger' ? 'alert' : 'status'}
      aria-live={live ? 'polite' : undefined}
    >
      <span className="relative flex items-center justify-center" style={{ width: ART, height: ART }}>
        <AnimatePresence initial={false}>
          <m.span
            key={tone}
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.2, ease: 'linear' }}
          >
            <Art tone={tone} />
          </m.span>
        </AnimatePresence>
      </span>
      <Title level="2" weight="2" Component="h1" className="mt-4 !text-title2 text-ds-text">{title}</Title>
      {parts && (
        <LargeTitle Component="p" weight="1" className="tabular mt-1 !text-amount-m text-ds-text">
          {parts.digits}
          {parts.unit && <span className="ml-1.5 !text-amount-unit-s text-ds-text-tertiary">{parts.unit}</span>}
        </LargeTitle>
      )}
      {detail && <Subheadline level="2" Component="div" className="tabular mt-1 max-w-80 text-ds-text-secondary">{detail}</Subheadline>}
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
    <ol aria-label={label} className="m-0 flex w-full list-none flex-col px-6">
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
