import { cn } from '@/shared/lib/utils'
import { useEffect, useState } from 'react'

/**
 * Setup progress ring (Telegram Wallet "finish setup"). TGUI has no ring.
 * `value` is 0..1. Decorative: the caller states the progress in text.
 * Large rings (>= 96 px, the checklist page: Walt 104 pt, 8 pt stroke, a
 * 28 pt bold accent label) fill from empty once on mount.
 */
export function ProgressRing({ value, size = 40, className }: { value: number, size?: number, className?: string }) {
  const large = size >= 96
  const stroke = large ? 8 : size >= 56 ? 5 : 3.5
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  const clamped = Math.min(1, Math.max(0, value))
  const [shown, setShown] = useState(large ? 0 : clamped)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(clamped))
    return () => cancelAnimationFrame(frame)
  }, [clamped])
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
          className={cn('stroke-ds-accent motion-safe:transition-[stroke-dashoffset]', large ? 'motion-safe:duration-700 motion-safe:ease-out' : 'motion-safe:duration-300')}
        />
      </svg>
      <span className={cn('tabular absolute text-ds-link', large ? 'text-[28px] font-bold leading-none' : 'text-[11px] font-semibold')}>
        {Math.round(clamped * 100)}
        %
      </span>
    </span>
  )
}
