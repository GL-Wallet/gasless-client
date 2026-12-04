import { cn } from '@/shared/lib/utils'
import { useEffect, useState } from 'react'

/**
 * Setup progress ring (Telegram Wallet "finish setup"). TGUI has no ring.
 * `value` is 0..1. Decorative: the caller states the progress in text.
 * Large rings (>= 96 px, the checklist page: Walt 104 pt, 8 pt stroke, a
 * 28 pt bold accent label) fill from empty once on mount. `arc`: Walt ref-29's open
 * ring, a 300° track with the gap at the bottom.
 */
export function ProgressRing({ value, size = 40, arc, className }: { value: number, size?: number, arc?: boolean, className?: string }) {
  const large = size >= 96
  const stroke = large ? 8 : size >= 56 ? 5 : size <= 32 ? 2.5 : 3.5
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  // Open arc: the track is 5/6 of the circle; the SVG turns so the gap sits at the bottom.
  const track = arc ? length * 5 / 6 : length
  const clamped = Math.min(1, Math.max(0, value))
  const [shown, setShown] = useState(large ? 0 : clamped)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(clamped))
    return () => cancelAnimationFrame(frame)
  }, [clamped])
  return (
    <span aria-hidden className={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={arc ? 'rotate-[120deg]' : '-rotate-90'}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${track} ${length}`} className="stroke-ds-fill-strong" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${track * shown} ${length}`}
          strokeOpacity={shown > 0 ? 1 : 0}
          className={cn('stroke-ds-accent motion-safe:transition-[stroke-dasharray]', large ? 'motion-safe:duration-700 motion-safe:ease-out' : 'motion-safe:duration-300')}
        />
      </svg>
      <span className={cn('tabular absolute text-ds-link', large ? 'text-[28px] font-bold leading-none' : size <= 32 ? 'text-[10px] font-semibold' : 'text-[11px] font-semibold')}>
        {Math.round(clamped * 100)}
        %
      </span>
    </span>
  )
}
