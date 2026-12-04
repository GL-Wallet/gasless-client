import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from '@/shared/lib/utils'
import { Avatar, Tappable } from '@telegram-apps/telegram-ui'
import { ArrowUpDown } from 'lucide-react'
import { forwardRef, useCallback, useLayoutEffect, useRef, useState } from 'react'

const STEPS = ['', 'walt-swap__amount--m', 'walt-swap__amount--s'] as const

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
  return { ref, className: STEPS[step] }
}

function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const r of refs) {
      if (typeof r === 'function')
        r(node)
      else if (r)
        (r as { current: T | null }).current = node
    }
  }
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
  return (
    <div className={cn('walt-swap', error && 'walt-swap--error', className)}>
      <div className="flex min-h-7 items-center gap-2">
        <Avatar size={28} src={icon} alt="" />
        <Label htmlFor={labelFor} className="walt-swap__label min-w-0 flex-1 truncate">{label}</Label>
        {aside && <span className="walt-swap__aside flex shrink-0 items-center">{aside}</span>}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <span className="walt-swap__unit">{unit}</span>
      </div>
      <div className="walt-swap__sub">{sub}</div>
    </div>
  )
}

export const SwapAmountInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { display: string }>(
  ({ display, className, ...props }, ref) => {
    const fit = useFitStep(display)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const setRef = useCallback(mergeRefs<HTMLInputElement>(ref, fit.ref as Ref<HTMLInputElement>), [ref])
    return <input ref={setRef} {...props} className={cn('walt-swap__amount', fit.className, className)} />
  },
)
SwapAmountInput.displayName = 'SwapAmountInput'

/** The receive amount; `approx` puts a small hint-coloured "≈" before it, so the number stays the hero. */
export function SwapAmountOutput({ value, muted, approx }: { value: string, muted?: boolean, approx?: boolean }) {
  const fit = useFitStep(value)
  return (
    <output ref={fit.ref as Ref<HTMLOutputElement>} className={cn('walt-swap__amount block truncate', fit.className, muted && 'walt-swap__amount--muted')}>
      {approx && <span className="walt-swap__approx">≈</span>}
      {value}
    </output>
  )
}

/** The accent text action in the label row ("Max", "Deposit"). */
export function SwapAsideAction({ children, onClick }: { children: ReactNode, onClick: () => void }) {
  return (
    <Tappable Component="button" type="button" onClick={onClick} className="-my-2 min-h-11 rounded-lg px-1 text-ds-link">
      {children}
    </Tappable>
  )
}

/** The hairline between the halves with the bare ↑↓ swap glyph on its right end (32 pt target, no disc). */
export function SwapDivider({ onSwap, label }: { onSwap?: () => void, label: string }) {
  return (
    <div className="walt-swap-divider">
      {onSwap
        ? (
            <Tappable Component="button" type="button" onClick={onSwap} aria-label={label} className="walt-swap-divider__button walt-swap-divider__button--active">
              <ArrowUpDown />
            </Tappable>
          )
        : <span aria-hidden className="walt-swap-divider__button"><ArrowUpDown /></span>}
    </div>
  )
}
