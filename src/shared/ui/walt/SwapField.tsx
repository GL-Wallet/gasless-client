import type { ReactNode, Ref } from 'react'
import NumberFlow from '@number-flow/react'
import { Avatar, Tappable } from '@telegram-apps/telegram-ui'
import { ArrowUpDown } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'

const STEPS = ['', 'walt-swap__amount--m', 'walt-swap__amount--s'] as const
/** The px of each step, for the animated (visible) copy of the amount. */
const STEP_PX = [56, 44, 34] as const
/** The send amount's shrink spring: settles in ~200 ms, no visible overshoot. */
const SHRINK_SPRING = { type: 'spring', stiffness: 520, damping: 40, mass: 0.6 } as const
/** The send amount's digit slide (SendAmountScreen). */
const DIGIT = { duration: 0.16, ease: [0.2, 0.8, 0.2, 1] } as const

/**
 * 56, then 44, then 34 pt: the largest step whose digits fit the field's width, so a long
 * value never runs into the unit (the row keeps its 12 pt gap). Measured, not counted.
 */
function useFitStep(text: string) {
  const ref = useRef<HTMLElement | null>(null)
  const [step, setStep] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el)
      return
    let next = 0
    for (; next < STEPS.length - 1; next++) {
      el.classList.remove(...STEPS.filter(Boolean))
      if (STEPS[next])
        el.classList.add(STEPS[next])
      if (el.scrollWidth <= el.clientWidth)
        break
    }
    el.classList.remove(...STEPS.filter(Boolean))
    setStep(next)
  }, [text])
  return { ref, className: STEPS[step], px: STEP_PX[step] }
}

/** Shakes (6 pt, 3 cycles, 300 ms) with the error haptic the moment `error` turns on, like the send amount. */
function useShakeOnError(error: boolean | undefined) {
  const [tick, setTick] = useState(0)
  const was = useRef(!!error)
  useEffect(() => {
    if (error && !was.current) {
      setTick(n => n + 1)
      hapticNotify('error')
    }
    was.current = !!error
  }, [error])
  return tick
}

/**
 * One half of the Walt exchange screen (pattern 9, ref-23..25): the token icon and
 * label, an aside on the right (balance, Max), the big amount with the unit in hint
 * colour, and a 15 pt sub line (fiat value, minimum, or the error in red).
 * Layout only: the caller owns parsing, validation and the amount itself.
 */
export function SwapField({ icon, label, labelFor, aside, unit, sub, error, children, className }: {
  icon: string
  label: ReactNode
  /** The input id, so the label names it. */
  labelFor?: string
  aside?: ReactNode
  unit: ReactNode
  sub?: ReactNode
  error?: boolean
  /** SwapAmountInput or SwapAmountOutput. */
  children: ReactNode
  className?: string
}) {
  const Label = labelFor ? 'label' : 'span'
  const reduced = useReducedMotion()
  const shake = useShakeOnError(error)
  return (
    <div className={cn('walt-swap', error && 'walt-swap--error', className)}>
      <div className="flex min-h-7 items-center gap-2">
        <Avatar size={28} src={icon} alt="" />
        <Label htmlFor={labelFor} className="walt-swap__label min-w-0 flex-1 truncate">{label}</Label>
        {aside && <span className="walt-swap__aside flex shrink-0 items-center">{aside}</span>}
      </div>
      <m.div
        key={shake}
        animate={shake && !reduced ? { x: [0, -6, 6, -6, 6, -6, 0] } : { x: 0 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className="mt-3 flex items-center gap-3"
      >
        <div className="min-w-0 flex-1">{children}</div>
        <span className="walt-swap__unit">{unit}</span>
      </m.div>
      <div className="walt-swap__sub">{sub}</div>
    </div>
  )
}

/**
 * The "You pay" amount, driven by the keypad model (never a free text field):
 * each character slides in and out like the Send amount, the size springs down
 * as it grows, and after Max or a swap the whole number rolls (NumberFlow).
 */
export function SwapAmountDisplay({ text, roll, placeholder = '0', label, caret }: {
  /** The localised amount to draw ("12,5"). */
  text: string
  roll?: number
  placeholder?: string
  /** Accessible name, e.g. "You pay: 12.5 USDT". */
  label: string
  /** A blinking accent caret after the digits (desktop: the field is typed into). */
  caret?: boolean
}) {
  const fit = useFitStep(text || placeholder)
  const reduced = useReducedMotion()
  return (
    <m.output
      ref={fit.ref as Ref<HTMLOutputElement>}
      aria-live="polite"
      aria-label={label}
      data-testid="exchange-pay-amount"
      initial={false}
      animate={{ fontSize: `${fit.px}px` }}
      transition={reduced ? { duration: 0 } : SHRINK_SPRING}
      className="walt-swap__amount flex items-center overflow-hidden whitespace-nowrap"
    >
      {roll !== undefined
        ? <NumberFlow value={roll} format={{ maximumFractionDigits: 6, useGrouping: false }} animated={!reduced} className="tabular" />
        : text
          ? (
              <AnimatePresence initial={false} mode="popLayout">
                {Array.from(text).map((ch, i) => (
                  <m.span
                    // eslint-disable-next-line react/no-array-index-key -- position is the identity of a typed character
                    key={`${i}-${ch}`}
                    initial={reduced ? false : { y: '0.3em', opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { y: '0.3em', opacity: 0 }}
                    transition={DIGIT}
                    className="inline-block"
                  >
                    {ch}
                  </m.span>
                ))}
              </AnimatePresence>
            )
          : <span className="walt-swap__amount--placeholder">{placeholder}</span>}
      {caret && roll === undefined && <span aria-hidden data-caret className="walt-caret" />}
    </m.output>
  )
}

/**
 * The receive amount; `approx` puts a small hint-coloured "≈" before it, so the number stays the hero.
 * With `numeric` the digits roll (NumberFlow) as the quote changes; `value` stays the measured text.
 */
export function SwapAmountOutput({ value, numeric, muted, approx }: { value: string, numeric?: number, muted?: boolean, approx?: boolean }) {
  const fit = useFitStep(value)
  const reduced = useReducedMotion()
  // A rolling NumberFlow cannot be measured mid-roll: size it by the length of its text.
  const len = value.length + (approx ? 1 : 0)
  const stepClass = numeric !== undefined ? STEPS[len <= 6 ? 0 : len <= 8 ? 1 : 2] : fit.className
  return (
    <output ref={numeric === undefined ? fit.ref as Ref<HTMLOutputElement> : undefined} className={cn('walt-swap__amount block truncate', stepClass, muted && 'walt-swap__amount--muted')}>
      {approx && <span className="walt-swap__approx">≈</span>}
      {numeric !== undefined
        ? <NumberFlow value={numeric} format={{ maximumFractionDigits: 2, useGrouping: true }} animated={!reduced} className="tabular" />
        : value}
    </output>
  )
}

/** The accent text action in the label row ("Max", "Deposit"). 44 pt both axes: the row is
    emotional real estate for a one-tap action, and "Max" is only ~24 pt of glyph. */
export function SwapAsideAction({ children, onClick }: { children: ReactNode, onClick: () => void }) {
  return (
    <Tappable Component="button" type="button" onClick={onClick} className="-my-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-ds-link">
      {children}
    </Tappable>
  )
}

/** The seam between the two cards with a 44 pt glass ↑↓ circle over it (Walt ref-23); it turns 180° on each tap. */
export function SwapDivider({ onSwap, label }: { onSwap?: () => void, label: string }) {
  const reduced = useReducedMotion()
  const [turns, setTurns] = useState(0)
  const glyph = (
    <m.span
      className="flex"
      initial={false}
      animate={{ rotate: turns * 180 }}
      transition={reduced ? { duration: 0 } : { duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
    >
      <ArrowUpDown />
    </m.span>
  )
  return (
    <div className="walt-swap-divider">
      {onSwap
        ? (
            <Tappable
              Component="button"
              type="button"
              data-testid="exchange-swap"
              onClick={() => {
                hapticSelection()
                setTurns(n => n + 1)
                onSwap()
              }}
              aria-label={label}
              className="walt-swap-divider__button walt-swap-divider__button--active"
            >
              {glyph}
            </Tappable>
          )
        : <span aria-hidden className="walt-swap-divider__button">{glyph}</span>}
    </div>
  )
}
