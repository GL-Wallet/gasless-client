import { m } from 'motion/react'
import { useId } from 'react'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

export type StateScene = 'empty' | 'success' | 'connect' | 'error'

interface StateArtProps {
  scene: StateScene
  size?: number
  /** Change it to replay the success draw. */
  playKey?: number
}

/**
 * State illustrations (empty, success, connect, error): one glass orb, drawn in code (our own art,
 * no licence), ~1 KB each. Colours come from the direction tokens, so the same
 * SVG follows light and dark. CSS loops (float, rise, dash) stop under
 * prefers-reduced-motion; the motion draws follow MotionConfig reducedMotion="user".
 * Decorative: the screen's text carries the meaning.
 */
export function StateArt({ scene, size = 128, playKey = 0 }: StateArtProps) {
  const pauseRef = useOffscreenPause<SVGSVGElement>()
  const id = useId().replace(/:/g, '')
  const orb = `orb-${id}`
  const muted = `muted-${id}`
  const shine = `shine-${id}`

  return (
    <svg ref={pauseRef} aria-hidden width={size} height={size} viewBox="0 0 128 128" className="shrink-0 overflow-visible">
      <defs>
        <radialGradient id={orb} cx="36%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="18%" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="58%" style={{ stopColor: 'var(--gl-brand, var(--ds-accent))' }} />
          <stop offset="100%" style={{ stopColor: 'var(--gl-brand-2, var(--ds-link))' }} />
        </radialGradient>
        <radialGradient id={muted} cx="36%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="60%" style={{ stopColor: 'var(--ds-hint)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--ds-text-secondary)' }} />
        </radialGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Contact shadow: anchors the floating orb. */}
      <ellipse cx="64" cy="118" rx="26" ry="4" fill="var(--ds-text)" opacity="0.08" />

      {scene === 'empty' && (
        <>
          <g className="ill-float">
            <circle cx="64" cy="62" r="38" fill={`url(#${orb})`} />
            <ellipse cx="52" cy="44" rx="16" ry="9" fill={`url(#${shine})`} />
            {/* Receive arrow: money comes in here. */}
            <path d="M64 50 V76 M53 66 L64 77 L75 66" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {[{ x: 98, r: 4, d: '0s' }, { x: 30, r: 3, d: '1.1s' }, { x: 88, r: 2.5, d: '2.2s' }].map(b => (
            <circle key={b.x} cx={b.x} cy="40" r={b.r} fill="var(--gl-brand, var(--ds-accent))" fillOpacity="0.5" className="ill-rise" style={{ animationDelay: b.d }} />
          ))}
        </>
      )}

      {scene === 'success' && (
        <g key={playKey}>
          {[0, 1].map(i => (
            <m.circle
              key={i}
              cx="64"
              cy="62"
              r="38"
              fill="none"
              stroke="var(--gl-brand, var(--ds-accent))"
              strokeWidth="2"
              initial={{ scale: 1, opacity: 0.6 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 1.4, delay: 0.15 + i * 0.35, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: '64px 62px' }}
            />
          ))}
          <m.g
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', duration: 0.6, bounce: 0.25 }}
            style={{ transformOrigin: '64px 62px' }}
          >
            <circle cx="64" cy="62" r="38" fill={`url(#${orb})`} />
            <ellipse cx="52" cy="44" rx="16" ry="9" fill={`url(#${shine})`} />
            <m.path
              d="M48 63 L59 74 L81 51"
              fill="none"
              stroke="#ffffff"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, delay: 0.3, ease: [0.65, 0, 0.35, 1] }}
            />
          </m.g>
        </g>
      )}

      {scene === 'connect' && (
        <>
          <path d="M34 66 C 48 34, 80 34, 94 66" fill="none" stroke="var(--gl-brand, var(--ds-accent))" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 10" className="ill-dash" />
          <g className="ill-float">
            <circle cx="30" cy="74" r="20" fill={`url(#${orb})`} />
            <ellipse cx="24" cy="65" rx="8" ry="5" fill={`url(#${shine})`} />
          </g>
          <g className="ill-float" style={{ animationDelay: '-2.4s' }}>
            <circle cx="98" cy="74" r="20" fill={`url(#${orb})`} />
            <ellipse cx="92" cy="65" rx="8" ry="5" fill={`url(#${shine})`} />
          </g>
        </>
      )}

      {scene === 'error' && (
        <g>
          <circle cx="64" cy="62" r="38" fill={`url(#${muted})`} opacity="0.9" />
          <ellipse cx="52" cy="44" rx="16" ry="9" fill={`url(#${shine})`} />
          {/* A ring with a gap: interrupted, not broken. */}
          <circle cx="64" cy="62" r="48" fill="none" stroke="var(--ds-text-secondary)" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="250 52" transform="rotate(-62 64 62)" />
          <path d="M64 48 V66" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />
          <circle cx="64" cy="77" r="3.5" fill="#ffffff" />
        </g>
      )}
    </svg>
  )
}
