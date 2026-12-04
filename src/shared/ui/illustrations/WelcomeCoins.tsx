import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import { useId } from 'react'
import './illustrations.css'

type Glyph = 'usdt' | 'trx' | 'spark'

interface Coin {
  glyph: Glyph
  /** position and size in % of the box */
  left: number
  top: number
  size: number
  tilt: number
  duration: number
  delay: number
}

// Composition: a big USDT coin centre-left, TRX upper-right, spark coin small,
// one USDT coin cropped by the edge for depth (as in a hero shot).
const COINS: Coin[] = [
  { glyph: 'usdt', left: 14, top: 14, size: 46, tilt: -14, duration: 6.5, delay: 0 },
  { glyph: 'trx', left: 62, top: 4, size: 32, tilt: 18, duration: 7.5, delay: -2 },
  { glyph: 'spark', left: 66, top: 52, size: 26, tilt: -8, duration: 5.5, delay: -1 },
  { glyph: 'usdt', left: -10, top: 60, size: 34, tilt: 24, duration: 8, delay: -3 },
]

const SPARKLES = [
  { left: 58, top: 18, size: 9, delay: 0 },
  { left: 12, top: 10, size: 6, delay: -1.2 },
  { left: 86, top: 46, size: 7, delay: -0.6 },
  { left: 34, top: 66, size: 8, delay: -1.8 },
]

interface WelcomeCoinsProps {
  className?: string
}

/**
 * Welcome hero: USDT and TRX coins floating in 3D with sparkles. Drawn in code,
 * our own art: the glyphs are generic (a Tugrik-style T for USDT, a faceted T for
 * TRX), not the Tether or TRON logos. Colours: --coin-face/--coin-edge/--coin-glyph,
 * set per identity, with brand fallbacks. CSS 3D (perspective + rotateY sway),
 * transform only, stopped under prefers-reduced-motion. ~2 KB, no runtime.
 * Fills its box (give it a size, e.g. aspect-square w-full). Decorative.
 */
export function WelcomeCoins({ className }: WelcomeCoinsProps) {
  return (
    <div aria-hidden className={cn('relative', className)} style={{ perspective: 700 }}>
      {COINS.map((c, i) => (
        <div
          key={i}
          className="ill-sway absolute"
          style={{
            'left': `${c.left}%`,
            'top': `${c.top}%`,
            'width': `${c.size}%`,
            'aspectRatio': '1',
            '--ill-tilt': `${c.tilt}deg`,
            'animationDuration': `${c.duration}s`,
            'animationDelay': `${c.delay}s`,
          } as CSSProperties}
        >
          <div className="ill-spin3d size-full" style={{ animationDuration: `${c.duration * 0.9}s`, animationDelay: `${c.delay}s`, transformStyle: 'preserve-3d' }}>
            <CoinSvg glyph={c.glyph} />
          </div>
        </div>
      ))}
      {SPARKLES.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className="ill-twinkle absolute"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: `${s.size}%`, animationDelay: `${s.delay}s` }}
        >
          <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill="var(--coin-sparkle, #ffffff)" />
        </svg>
      ))}
    </div>
  )
}

function CoinSvg({ glyph }: { glyph: Glyph }) {
  const id = useId().replace(/:/g, '')
  const face = `face-${id}`
  const face2 = 'var(--coin-face, var(--gl-brand, var(--ds-accent)))'
  const edge = 'var(--coin-edge, color-mix(in srgb, var(--gl-brand, var(--ds-accent)) 70%, #000))'
  const ink = 'var(--coin-glyph, var(--gl-ink, #0e110d))'
  return (
    <svg viewBox="0 0 100 100" className="size-full overflow-visible">
      <defs>
        <radialGradient id={face} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="35%" style={{ stopColor: face2 }} />
          <stop offset="100%" style={{ stopColor: face2 }} />
        </radialGradient>
      </defs>
      {/* Edge (thickness), then the face slightly up-left: reads as a 3D coin. */}
      <circle cx="53" cy="54" r="44" fill={edge} />
      <circle cx="49" cy="49" r="44" fill={`url(#${face})`} />
      <circle cx="49" cy="49" r="35" fill="none" stroke={ink} strokeOpacity="0.18" strokeWidth="3" strokeDasharray="4 5" />
      {glyph === 'usdt' && (
        <path d="M30 31 H68 M49 31 V71 M36 45 C44 49 54 49 62 45" fill="none" stroke={ink} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {glyph === 'trx' && (
        <path d="M27 32 L71 40 L52 72 Z M27 32 L52 52 L71 40 M52 52 L52 72" fill="none" stroke={ink} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {glyph === 'spark' && (
        <path d="M54 22 L36 54 H50 L44 78 L64 44 H50 Z" fill={ink} />
      )}
      {/* Glint */}
      <path d="M22 36 A30 30 0 0 1 40 18" fill="none" stroke="#ffffff" strokeOpacity="0.8" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}
