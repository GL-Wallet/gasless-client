import { cn } from '@/shared/lib/utils'

/**
 * Setup progress ring (Telegram Wallet "finish setup"). TGUI has no ring.
 * `value` is 0..1. Decorative: the caller states the progress in text.
 */
export function ProgressRing({ value, size = 40, className }: { value: number, size?: number, className?: string }) {
  const stroke = size >= 56 ? 5 : 3.5
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  const clamped = Math.min(1, Math.max(0, value))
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
          strokeDashoffset={length * (1 - clamped)}
          className="stroke-ds-accent motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300"
        />
      </svg>
      <span className="tabular absolute text-[11px] font-semibold text-ds-link-strong">
        {Math.round(clamped * 100)}
        %
      </span>
    </span>
  )
}
