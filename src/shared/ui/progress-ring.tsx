import { animate } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'

/**
 * Setup progress ring (Telegram Wallet "finish setup"). TGUI has no ring.
 * `value` is 0..1. Decorative: the caller states the progress in text.
 *
 * - Small rings (Home's row): a full circle, 11 pt label.
 * - `gauge` (the checklist page, Walt): a 270 degree gauge open at the
 *   bottom, an 8 pt gradient stroke and a 32 pt semibold accent label. It sweeps from
 *   `from` to `value` once on mount (700 ms ease-out) and the label counts
 *   along with it.
 */
export function ProgressRing({ value, from, size = 40, gauge = false, bare = false, className }: {
  value: number
  /** Ring only, no % label (inline next to text that states the progress). */
  bare?: boolean
  /** Gauge only: where the sweep starts (the previous progress). Default 0. */
  from?: number
  size?: number
  gauge?: boolean
  className?: string
}) {
  const gradId = `ring-${useId().replace(/:/g, '')}`
  const clamped = Math.min(1, Math.max(0, value))
  const reduced = useReducedMotion()
  const start = gauge && !reduced ? Math.min(1, Math.max(0, from ?? 0)) : clamped
  const [shown, setShown] = useState(start)
  const shownRef = useRef(start)

  useEffect(() => {
    if (!gauge || reduced) {
      setShown(clamped)
      return
    }
    const controls = animate(shownRef.current, clamped, {
      duration: 0.7,
      delay: 0.15,
      ease: [0, 0, 0.2, 1],
      onUpdate: (v) => {
        shownRef.current = v
        setShown(v)
      },
    })
    return () => controls.stop()
  }, [clamped, gauge, reduced])

  if (gauge) {
    const stroke = 8
    const r = (size - stroke) / 2
    const arc = 2 * Math.PI * r * 0.75
    const c = size / 2
    // From 135 degrees (bottom left) clockwise to 45 degrees (bottom right).
    const point = (deg: number) => {
      const rad = (deg * Math.PI) / 180
      return `${c + r * Math.cos(rad)} ${c + r * Math.sin(rad)}`
    }
    const d = `M ${point(135)} A ${r} ${r} 0 1 1 ${point(45)}`
    return (
      <span aria-hidden className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Walt's gauge: a 2-stop accent gradient along the arc. */}
          <defs>
            <linearGradient id={gradId} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="color-mix(in srgb, var(--ds-accent) 55%, #fff)" />
              <stop offset="1" stopColor="var(--ds-accent)" />
            </linearGradient>
          </defs>
          <path d={d} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-ds-fill-strong" />
          <path
            d={d}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={arc}
            strokeDashoffset={arc * (1 - shown)}
            stroke={`url(#${gradId})`}
          />
        </svg>
        <span className="tabular absolute text-[32px] font-semibold leading-none text-ds-link">
          {Math.round(shown * 100)}
          %
        </span>
      </span>
    )
  }

  const stroke = size >= 56 ? 5 : size <= 24 ? 2.5 : 3.5
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  return (
    <span aria-hidden className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-ds-fill-strong" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - shown)}
          className="stroke-ds-accent motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300"
        />
      </svg>
      {!bare && (
        <span className="tabular absolute text-[11px] font-semibold text-ds-link">
          {Math.round(clamped * 100)}
          %
        </span>
      )}
    </span>
  )
}
