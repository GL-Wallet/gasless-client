import { cn } from '@/shared/lib/utils'
import { m, useReducedMotion } from 'motion/react'

const EASE_DRAW = [0.33, 0, 0.2, 1] as const

/**
 * Biometrics glyph for the "Turn on Face ID" step (Walt: a crisp 73-75 pt
 * accent line glyph, about 4 pt strokes). Draws itself once on enter: the
 * corner brackets, then the face (about 600 ms). Still under reduced motion.
 * `kind` 'finger' draws fingerprint arcs (Android) instead of a face.
 */
export function BiometryGlyph({ kind = 'face', size = 76, className }: {
  kind?: 'face' | 'finger'
  size?: number
  className?: string
}) {
  const reduced = useReducedMotion()
  const draw = (delay: number, duration = 0.34) => reduced
    ? {}
    : {
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { pathLength: { delay, duration, ease: EASE_DRAW }, opacity: { delay, duration: 0.01 } },
      }
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

  return (
    <svg viewBox="0 0 76 76" aria-hidden className={cn('shrink-0 text-ds-link', className)} style={{ width: size, height: size }}>
      {kind === 'face'
        ? (
            <>
              {/* Corner brackets. */}
              <m.path {...stroke} {...draw(0)} d="M4 22V14C4 8.5 8.5 4 14 4h8" />
              <m.path {...stroke} {...draw(0.04)} d="M54 4h8c5.5 0 10 4.5 10 10v8" />
              <m.path {...stroke} {...draw(0.08)} d="M72 54v8c0 5.5-4.5 10-10 10h-8" />
              <m.path {...stroke} {...draw(0.12)} d="M22 72h-8C8.5 72 4 67.5 4 62v-8" />
              {/* Face. */}
              <m.path {...stroke} {...draw(0.3, 0.16)} d="M25 27v6" />
              <m.path {...stroke} {...draw(0.34, 0.16)} d="M51 27v6" />
              <m.path {...stroke} {...draw(0.38, 0.2)} d="M38 27v14c0 1.7-1.3 3-3 3h-2" />
              <m.path {...stroke} {...draw(0.44, 0.22)} d="M27 53c3 3 6.7 4.5 11 4.5S46 56 49 53" />
            </>
          )
        : (
            <>
              <m.path {...stroke} {...draw(0)} d="M18 22a26 26 0 0 1 40 0" />
              <m.path {...stroke} {...draw(0.08)} d="M14 46c0-14 10.7-25 24-25s24 11 24 25" />
              <m.path {...stroke} {...draw(0.16)} d="M24 62c-1.3-4-2-8.5-2-13 0-9 7.2-16 16-16s16 7 16 16v2" />
              <m.path {...stroke} {...draw(0.24)} d="M38 45c0 9 2 17 6 24" />
              <m.path {...stroke} {...draw(0.3)} d="M30 68c-1.5-6-2-11-2-18 0-5.5 4.5-10 10-10s10 4.5 10 10c0 6 1 11 3 16" />
            </>
          )}
    </svg>
  )
}
