import type { ReactNode } from 'react'
import type { StickerName } from './illustrations/sticker-registry'
import { isFlagOn } from '@/shared/config/flags'
import { SPRING } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Caption, LargeTitle, Spinner, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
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

/** The art box: one size for every state, so nothing under it moves. */
const ART = 112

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
    return <Sticker name={sticker} size={ART} loop={tone === 'pending' ? 'gentle' : 'once'} />
  return (
    <span className={cn('flex size-20 items-center justify-center rounded-full', TINTS[tone])}>
      <ToneIcon tone={tone} />
    </span>
  )
}

/**
 * Result hero with one fixed geometry for every state (Walt keeps the hero at a
 * fixed y; only the art changes). A 112 pt art box (animated sticker, or a
 * tinted 80 pt icon), the status as a 17 pt semibold line, the amount as the
 * only big number (40 pt), then one 15 pt line. A state change cross-fades the
 * art in place. Used by the in-progress screen and the result page, so the
 * hand-over from "Sending…" to "Sent" is the same pixels.
 */
export function ResultHero({ tone, title, amount, detail, children, live, className }: {
  tone: ResultTone
  title: string
  /** "25.5 USDT"; omitted for flows without a summary (the title is then the hero). */
  amount?: string
  /** One line under the amount ("Sent to Alice · TSeJ…NQZK"). */
  detail?: ReactNode
  /** Small print under the detail. */
  children?: ReactNode
  live?: boolean
  className?: string
}) {
  const reduced = useReducedMotion()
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
            initial={reduced ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.16 } }}
            transition={tone === 'success' ? SPRING.pop : { duration: 0.2 }}
          >
            <Art tone={tone} />
          </m.span>
        </AnimatePresence>
      </span>
      {amount
        ? (
            <>
              <Text weight="2" Component="h1" className="mt-5 text-ds-text">{title}</Text>
              <LargeTitle Component="p" weight="1" className="tabular mt-3 !text-amount-m text-ds-text">{amount}</LargeTitle>
            </>
          )
        : <Title level="2" weight="1" Component="h1" className="mt-5 text-ds-text">{title}</Title>}
      {detail && <Subheadline level="2" Component="div" className="tabular mt-4 max-w-80 text-ds-text-secondary">{detail}</Subheadline>}
      {children && <div className="mt-2 flex flex-col items-center gap-1">{children}</div>}
    </div>
  )
}

export interface ResultStep {
  label: string
  note?: ReactNode
  state: 'done' | 'current' | 'pending' | 'error'
}

/**
 * A light status list (Walt history rows): no card, no rail. An 8 pt dot,
 * a 15 pt label, the note as 13 pt secondary on the right. Done = accent,
 * the step in progress = grey with an accent pulse ring (1.2 s), waiting =
 * grey, so "Confirmed on TRON" never looks done before it is.
 */
export function ResultSteps({ steps, label }: { steps: ResultStep[], label?: string }) {
  const reduced = useReducedMotion()
  const dot = (state: ResultStep['state']) => state === 'error'
    ? 'bg-ds-danger'
    : state === 'done'
      ? 'bg-ds-accent'
      : 'bg-ds-text-tertiary/50'
  return (
    <ol aria-label={label} className="m-0 flex w-full list-none flex-col px-4">
      {steps.map(step => (
        <li key={step.label} className="flex min-h-9 items-center gap-3" aria-current={step.state === 'current' ? 'step' : undefined}>
          <span className="relative flex size-2 shrink-0">
            {step.state === 'current' && !reduced && (
              <m.span
                aria-hidden
                className="absolute inset-0 rounded-full bg-ds-accent"
                initial={{ scale: 1, opacity: 0.55 }}
                animate={{ scale: 2.6, opacity: 0 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: 'easeOut' }}
              />
            )}
            <span className={cn('relative size-2 rounded-full transition-colors duration-200', dot(step.state))} />
          </span>
          <Subheadline level="2" className={cn('min-w-0 flex-1 text-left', step.state === 'done' || step.state === 'error' ? 'text-ds-text' : 'text-ds-text-secondary')}>
            {step.label}
          </Subheadline>
          {step.note && <Caption level="1" className="shrink-0 text-right text-ds-text-secondary">{step.note}</Caption>}
        </li>
      ))}
    </ol>
  )
}
