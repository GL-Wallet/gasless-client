import { cn } from '@/shared/lib/utils'
import { m } from 'motion/react'
import { useTranslation } from 'react-i18next'

export type PinDotsState = 'idle' | 'error'

/**
 * Passcode progress: one dot per digit, filled as digits arrive. On `error`
 * the row shakes once (transform only; still under reduced motion, the colour
 * and the caller's message still say it) and the dots turn red. Change
 * `errorKey` to replay the shake for a repeated error.
 */
export function PinDots({ length, filled, state = 'idle', errorKey, className }: {
  length: number
  filled: number
  state?: PinDotsState
  errorKey?: number
  className?: string
}) {
  const { t } = useTranslation()
  const error = state === 'error'
  return (
    <m.div
      key={errorKey}
      role="img"
      aria-label={t('keypad.dots', { defaultValue: '{{filled}} of {{length}} digits entered', filled, length })}
      className={cn('flex items-center justify-center gap-[17px]', className)}
      initial={false}
      animate={error ? { x: [0, -10, 10, -10, 10, -7, 7, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      {Array.from({ length }, (_, i) => {
        const on = i < filled
        return (
          <span
            key={i}
            className={cn(
              'size-3.5 rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-100 ease-out',
              error
                ? 'border-ds-destructive bg-ds-destructive'
                : on
                  ? 'border-ds-text bg-ds-text'
                  : 'border-ds-text-secondary bg-transparent',
            )}
          />
        )
      })}
    </m.div>
  )
}
