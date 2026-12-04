import { useReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { useAnimate } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export type PinDotsState = 'idle' | 'error'

/**
 * Passcode progress (iOS passcode pattern): one 12 pt dot per digit, 18 pt
 * apart. Empty dots are 1 pt rings at 60% of the text colour; a typed digit
 * fills its dot with a 120 ms pop (0.6 to 1). On `error` the dots turn red
 * and the row shakes +-10 pt three times in 400 ms (transform only; still
 * under reduced motion, where the colour and the caller's message still say
 * it). A new `errorKey` replays the shake for a repeated error.
 */
export function PinDots({ length, filled, state = 'idle', errorKey, className }: {
  length: number
  filled: number
  state?: PinDotsState
  errorKey?: number
  className?: string
}) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  const error = state === 'error'
  const [scope, animate] = useAnimate<HTMLDivElement>()
  const shownKey = useRef(errorKey)

  // Shake on the element that stays mounted: remounting it would apply the
  // keyframes' end state without playing them.
  useEffect(() => {
    if (!error || shownKey.current === errorKey)
      return
    shownKey.current = errorKey
    if (reduced || !scope.current)
      return
    void animate(scope.current, { x: [0, -10, 10, -10, 10, -10, 10, 0] }, { duration: 0.4, ease: 'easeInOut' })
  }, [error, errorKey, reduced, animate, scope])

  return (
    <div
      ref={scope}
      role="img"
      aria-label={t('keypad.dots', { defaultValue: '{{filled}} of {{length}} digits entered', filled, length })}
      className={cn('flex items-center justify-center gap-[18px]', className)}
    >
      {Array.from({ length }, (_, i) => {
        const on = i < filled
        return (
          <span
            key={i}
            className={cn(
              'size-3 rounded-full border transition-[background-color,border-color] duration-[120ms] ease-out',
              error
                ? 'border-ds-destructive bg-ds-destructive'
                : on
                  ? 'border-ds-text bg-ds-text'
                  : 'border-ds-text/60 bg-transparent',
              on && !error && !reduced && 'animate-[gl-dot-pop_120ms_ease-out]',
            )}
          />
        )
      })}
    </div>
  )
}
