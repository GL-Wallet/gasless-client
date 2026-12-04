import { m } from 'motion/react'
import { useId } from 'react'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

interface VaultShieldProps {
  size?: number
  className?: string
}

/**
 * Passcode intro: a shield with a padlock whose shackle clicks shut once on
 * mount, with sparkles. Our own art, drawn in code, brand-token colours with
 * Telegram fallbacks. The shackle drop follows MotionConfig reducedMotion="user";
 * sparkles stop under prefers-reduced-motion. Decorative.
 */
export function VaultShield({ size = 150, className }: VaultShieldProps) {
  const pauseRef = useOffscreenPause<SVGSVGElement>()
  const id = useId().replace(/:/g, '')
  const grad = `shield-${id}`
  const brand = 'var(--gl-brand, var(--ds-accent))'
  const ink = 'var(--mascot-ink, var(--gl-ink, #0e110d))'
  return (
    <svg ref={pauseRef} aria-hidden width={size} height={size} viewBox="0 0 160 160" className={className} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="40%" style={{ stopColor: brand }} />
          <stop offset="100%" style={{ stopColor: brand }} />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="150" rx="36" ry="5" fill="var(--ds-text)" opacity="0.1" />
      <g className="ill-float">
        <path d="M80 10 L134 30 V74 C134 108 112 132 80 144 C48 132 26 108 26 74 V30 Z" fill={`url(#${grad})`} stroke={ink} strokeWidth="4" strokeLinejoin="round" />
        <path d="M80 22 L122 38 V74 C122 100 106 120 80 131" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="4" strokeLinecap="round" />
        {/* Padlock: the shackle drops and clicks shut once on mount. */}
        <m.path
          d="M64 74 V62 A16 16 0 0 1 96 62 V74"
          fill="none"
          stroke={ink}
          strokeWidth="7"
          strokeLinecap="round"
          initial={{ y: -12 }}
          animate={{ y: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 16, delay: 0.35 }}
        />
        <rect x="54" y="72" width="52" height="40" rx="10" fill="var(--ds-surface)" stroke={ink} strokeWidth="4" />
        <circle cx="80" cy="88" r="6" fill={ink} />
        <path d="M80 92 V102" stroke={ink} strokeWidth="5" strokeLinecap="round" />
      </g>
      {[{ x: 18, y: 26, s: 10, d: '0s' }, { x: 132, y: 102, s: 8, d: '-1.3s' }, { x: 140, y: 18, s: 6, d: '-0.6s' }].map(p => (
        <path
          key={p.x}
          className="ill-twinkle"
          style={{ animationDelay: p.d }}
          d={`M${p.x} ${p.y - p.s} C${p.x + 1} ${p.y - 2} ${p.x + 2} ${p.y - 1} ${p.x + p.s} ${p.y} C${p.x + 2} ${p.y + 1} ${p.x + 1} ${p.y + 2} ${p.x} ${p.y + p.s} C${p.x - 1} ${p.y + 2} ${p.x - 2} ${p.y + 1} ${p.x - p.s} ${p.y} C${p.x - 2} ${p.y - 1} ${p.x - 1} ${p.y - 2} ${p.x} ${p.y - p.s} Z`}
          fill={brand}
        />
      ))}
    </svg>
  )
}
