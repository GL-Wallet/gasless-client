import { useId } from 'react'
import { cn } from '@/shared/lib/utils'

/**
 * The splash's eight Telegram-gold stars (index.html `.glb-x`, same fixed
 * constellation, sizes 6/10/14 pt and twinkle timings), centred on the parent
 * (which must be positioned). Offsets are from the parent's centre, as on the
 * splash, where the centre is the logo's. `spread` scales the offsets so the
 * constellation can sit around something wider or narrower than the logo.
 * Decorative; always twinkles (KEEP-LIST M11).
 */
const STARS = [
  { x: -128, y: -50, s: 14, d: 0, t: 1.8 },
  { x: 120, y: 44, s: 14, d: -0.9, t: 2 },
  { x: 112, y: -70, s: 10, d: -0.4, t: 1.5 },
  { x: -112, y: 58, s: 10, d: -1.2, t: 1.7 },
  { x: 30, y: -86, s: 10, d: -0.7, t: 1.4 },
  { x: -58, y: -80, s: 6, d: -1, t: 1.3 },
  { x: 146, y: -14, s: 6, d: -0.2, t: 1.6 },
  { x: -150, y: 8, s: 6, d: -1.5, t: 1.9 },
] as const

const STAR = 'M12 2.6l2.75 5.82 6.4.78-4.72 4.4 1.24 6.33L12 16.84l-5.67 3.09 1.24-6.33-4.72-4.4 6.4-.78z'

export function GoldStars({ spread = 1, className }: { spread?: number, className?: string }) {
  const gold = `gl-gold-${useId().replace(/:/g, '')}`
  return (
    <div aria-hidden className={cn('gl-stars', className)}>
      <svg width="0" height="0" className="absolute">
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe066" />
          <stop offset=".55" stopColor="#ffb820" />
          <stop offset="1" stopColor="#f28a0c" />
        </linearGradient>
      </svg>
      {STARS.map(st => (
        <svg
          key={`${st.x},${st.y}`}
          className="gl-star"
          viewBox="0 0 24 24"
          style={{
            '--x': `${Math.round(st.x * spread)}px`,
            '--y': `${Math.round(st.y * spread)}px`,
            'width': st.s,
            'animationDelay': `${st.d}s`,
            'animationDuration': `${st.t}s`,
          } as React.CSSProperties}
        >
          <path d={STAR} fill={`url(#${gold})`} stroke={`url(#${gold})`} />
          <ellipse cx="10.4" cy="8.6" rx="1.5" ry="2.3" transform="rotate(25 10.4 8.6)" />
        </svg>
      ))}
    </div>
  )
}
