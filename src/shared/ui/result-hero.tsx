import type { ReactNode } from 'react'
import { SPRING } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Caption, LargeTitle, Section, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'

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
  /** Small print under the detail (support id, server message). */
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
      <span className="relative flex size-[120px] items-center justify-center">
        <AnimatePresence initial={false} mode="popLayout">
          <m.span
            key={tone}
            className="flex items-center justify-center"
            initial={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.12 } }}
            transition={tone === 'success' ? SPRING.pop : { duration: 0.18 }}
          >
            <ToneSticker tone={tone} exchange={exchange} />
          </m.span>
        </AnimatePresence>
      </span>
      <Title level="2" weight="1" Component="h1" className="mt-5 text-ds-text">{title}</Title>
      {amount && (
        <LargeTitle Component="p" weight="1" className="tabular mt-1 text-ds-text">{amount}</LargeTitle>
      )}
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

/**
 * A light status list (Walt ref-16/17 info rows): 10 pt dots on a 2 pt rail,
 * 15 pt regular labels, notes as captions. Done = accent, waiting = hint at 30%.
 */
export function ResultSteps({ steps, label }: { steps: ResultStep[], label?: string }) {
  const dot = (state: ResultStep['state']) => state === 'error'
    ? 'bg-ds-danger'
    : state === 'pending'
      ? 'bg-ds-text-tertiary/30'
      : 'bg-ds-accent'
  return (
    <Section className="w-full text-left">
      <ol aria-label={label} className="m-0 flex list-none flex-col px-4 py-3">
        {steps.map((step, i) => {
          const next = steps[i + 1]
          return (
            <li key={step.label} className="relative flex gap-3 pb-3 last:pb-0" aria-current={step.state === 'current' ? 'step' : undefined}>
              <span className="relative flex w-2.5 shrink-0 justify-center pt-[5px]">
                <span className={cn('relative z-[1] size-2.5 rounded-full transition-colors duration-200', dot(step.state))}>
                  {step.state === 'current' && <span className="absolute inset-0 animate-ping rounded-full bg-ds-accent opacity-40 motion-reduce:hidden" />}
                </span>
                {next && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute left-1/2 top-[17px] h-[calc(100%-2px)] w-0.5 -translate-x-1/2 rounded-full',
                      next.state === 'done' || next.state === 'current' ? 'bg-ds-accent' : 'bg-ds-text-tertiary/30',
                    )}
                  />
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <Subheadline level="1" className={step.state === 'pending' ? 'text-ds-text-secondary' : 'text-ds-text'}>{step.label}</Subheadline>
                {step.note && <Caption level="1" className="text-ds-text-secondary">{step.note}</Caption>}
              </span>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
