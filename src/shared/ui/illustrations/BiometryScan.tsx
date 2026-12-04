import { m, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CALM_SPRING, POP_SPRING } from './motion'

interface BiometryScanProps {
  /** 'face' (Face ID) or 'finger' (Touch ID / Android fingerprint): match BiometryManager.biometricType. */
  kind?: 'face' | 'finger'
  size?: number
  /** Change it to run the scan again. */
  playKey?: number
  className?: string
}

/**
 * Biometry opt-in icon: brackets close in, a scan line sweeps twice, then a
 * check badge pops on the face (or fingerprint). Our own art, drawn in code, in the
 * Telegram accent (button_color), thin lines like the iOS Face ID glyph. Calm springs;
 * the check pop is the one bouncy move. Under reduced motion it shows the finished
 * state at once. Decorative.
 */
export function BiometryScan({ kind = 'face', size = 120, playKey = 0, className }: BiometryScanProps) {
  const reduced = useReducedMotion()
  const [done, setDone] = useState(!!reduced)
  const brand = 'var(--ds-accent)'

  useEffect(() => {
    if (reduced) {
      setDone(true)
      return
    }
    setDone(false)
    const t = setTimeout(() => setDone(true), 1900)
    return () => clearTimeout(t)
  }, [playKey, reduced])

  const corner = (d: string, x: number, y: number) => (
    <m.path
      d={d}
      fill="none"
      stroke={brand}
      strokeWidth="4.5"
      strokeLinecap="round"
      initial={reduced ? false : { x, y, opacity: 0 }}
      animate={{ x: 0, y: 0, opacity: 1 }}
      transition={CALM_SPRING}
    />
  )

  return (
    <svg key={playKey} aria-hidden width={size} height={size} viewBox="0 0 100 100" className={className}>
      {corner('M8 30 V18 A10 10 0 0 1 18 8 H30', -6, -6)}
      {corner('M70 8 H82 A10 10 0 0 1 92 18 V30', 6, -6)}
      {corner('M92 70 V82 A10 10 0 0 1 82 92 H70', 6, 6)}
      {corner('M30 92 H18 A10 10 0 0 1 8 82 V70', -6, 6)}

      {/* The glyph stays: it ends as "face + check", not a generic check. */}
      <g>
        {kind === 'face'
          ? (
              <g fill="none" stroke={brand} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M36 36 V42 M64 36 V42" />
                <path d="M50 38 V56 H45" />
                <path d="M38 66 Q50 74 62 66" />
              </g>
            )
          : (
              <g fill="none" stroke={brand} strokeWidth="4.5" strokeLinecap="round">
                <path d="M32 44 A18 18 0 0 1 68 44 V54" />
                <path d="M40 72 A26 26 0 0 0 44 48 A6 6 0 0 1 56 48 V58 A30 30 0 0 1 52 74" />
                <path d="M50 48 V60 A22 22 0 0 1 46 76" />
                <path d="M32 54 V58 A20 20 0 0 1 30 66" />
              </g>
            )}
      </g>

      {!reduced && !done && (
        <m.rect
          x="14"
          width="72"
          height="4"
          rx="2"
          fill={brand}
          opacity="0.6"
          initial={{ y: 16 }}
          animate={{ y: [16, 80, 16, 80] }}
          transition={{ duration: 1.6, ease: 'easeInOut', delay: 0.3 }}
        />
      )}

      {/* Check badge, bottom-right */}
      <m.g
        initial={false}
        animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={reduced ? { duration: 0 } : POP_SPRING}
        style={{ transformOrigin: '80px 80px' }}
      >
        <circle cx="80" cy="80" r="15" fill={brand} stroke="var(--ds-surface)" strokeWidth="4" />
        <path d="M73 80 L78 85 L88 74" fill="none" stroke="var(--ds-on-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </m.g>
    </svg>
  )
}
