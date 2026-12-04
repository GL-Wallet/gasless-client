import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import { useId } from 'react'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

type Glyph = 'mark' | 'spark'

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

// Composition: one hero coin right of centre, a smaller one top-left, a spark
// coin low, one cropped by the right edge for depth. Our own glyphs only (the
// Gasless G and the spark), never the Tether or TRON marks.
const COINS: Coin[] = [
  { glyph: 'mark', left: 34, top: 18, size: 50, tilt: -12, duration: 6.5, delay: 0 },
  { glyph: 'spark', left: 4, top: 4, size: 30, tilt: 16, duration: 7.5, delay: -2 },
  { glyph: 'spark', left: 10, top: 62, size: 24, tilt: -10, duration: 5.5, delay: -1 },
  { glyph: 'mark', left: 80, top: 58, size: 34, tilt: 24, duration: 8, delay: -3 },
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
 * Welcome hero: Gasless coins floating in 3D with sparkles. Drawn in code, our
 * own art: the glyphs are the Gasless G and spark, never the Tether or TRON marks
 * (docs/design/ASSETS.md). Colours: --coin-face/--coin-edge/--coin-glyph,
 * set per identity, with brand fallbacks. CSS 3D (perspective + rotateY sway),
 * transform only, stopped under prefers-reduced-motion. ~2 KB, no runtime.
 * Fills its box (give it a size, e.g. aspect-square w-full). Decorative.
 */
export function WelcomeCoins({ className }: WelcomeCoinsProps) {
  const pauseRef = useOffscreenPause<HTMLDivElement>()
  return (
    <div ref={pauseRef} aria-hidden className={cn('relative', className)} style={{ perspective: 700 }}>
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
  const faceColour = 'var(--coin-face, var(--gl-brand, var(--ds-accent)))'
  const edge = 'var(--coin-edge, color-mix(in srgb, var(--gl-brand, var(--ds-accent)) 70%, #000))'
  const ink = 'var(--coin-glyph, var(--gl-ink, #0e110d))'
  // A coin seen slightly from above: an elliptical face over a ridged rim band.
  return (
    <svg viewBox="0 0 100 100" className="size-full overflow-visible">
      <defs>
        <radialGradient id={face} cx="35%" cy="28%" r="85%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="30%" style={{ stopColor: faceColour }} />
          <stop offset="100%" style={{ stopColor: faceColour }} />
        </radialGradient>
      </defs>
      {/* Rim band (thickness) with ridges */}
      <path d="M6 48 V58 A44 38 0 0 0 94 58 V48 Z" fill={edge} />
      <ellipse cx="50" cy="58" rx="44" ry="38" fill={edge} />
      <g stroke="#000000" strokeOpacity="0.18" strokeWidth="2">
        {[12, 20, 28, 36, 44, 52, 60, 68, 76, 84].map((x) => {
          const k = Math.sqrt(Math.max(0, 1 - ((x - 50) / 44) ** 2))
          return <line key={x} x1={x} y1={48 + 38 * k} x2={x} y2={58 + 38 * k} />
        })}
      </g>
      {/* Face */}
      <ellipse cx="50" cy="48" rx="44" ry="38" fill={`url(#${face})`} />
      <ellipse cx="50" cy="48" rx="35" ry="30" fill="none" stroke={ink} strokeOpacity="0.2" strokeWidth="2.5" />
      <g transform="translate(50 48) scale(1 0.86)">
        {glyph === 'mark' && (
          <g fill="none" stroke={ink} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" transform="translate(-50 -46)">
            <path d="M66 35 A19 19 0 1 0 69 54 H53" />
            <path d="M60 27 L69 26 L68 35" strokeWidth="5.5" />
          </g>
        )}
        {glyph === 'spark' && <path d="M4 -26 L-14 4 H0 L-6 28 L14 -6 H0 Z" fill={ink} />}
      </g>
      {/* Edge glint */}
      <path d="M16 36 A40 34 0 0 1 40 14" fill="none" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  )
}
