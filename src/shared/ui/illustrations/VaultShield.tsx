import { m } from 'motion/react'
import { useId } from 'react'
import './illustrations.css'

interface VaultShieldProps {
  size?: number
  className?: string
}

/**
 * Passcode intro: a shield with a vault dial that turns and clicks shut once on
 * mount, with sparkles. Our own art, drawn in code, brand-token colours with
 * Telegram fallbacks. The dial turn follows MotionConfig reducedMotion="user";
 * sparkles stop under prefers-reduced-motion. Decorative.
 */
export function VaultShield({ size = 150, className }: VaultShieldProps) {
  const id = useId().replace(/:/g, '')
  const grad = `shield-${id}`
  const brand = 'var(--gl-brand, var(--ds-accent))'
  const ink = 'var(--mascot-ink, var(--gl-ink, #0e110d))'
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 160 160" className={className} style={{ overflow: 'visible' }}>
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
        {/* Vault dial */}
        <circle cx="80" cy="78" r="30" fill="var(--ds-surface)" stroke={ink} strokeWidth="4" />
        <m.g
          style={{ transformOrigin: '80px 78px' }}
          initial={{ rotate: -140 }}
          animate={{ rotate: [-140, 40, 0] }}
          transition={{ duration: 1.4, times: [0, 0.7, 1], ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        >
          {[0, 60, 120, 180, 240, 300].map(a => (
            <line key={a} x1="80" y1="56" x2="80" y2="62" stroke={ink} strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} 80 78)`} />
          ))}
          <path d="M80 78 L80 60" stroke={ink} strokeWidth="5" strokeLinecap="round" />
        </m.g>
        <circle cx="80" cy="78" r="6" fill={ink} />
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
