import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import { useId } from 'react'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

type Glyph = 'dollar' | 'bolt' | 'arrow'

interface Coin {
  glyph: Glyph
  /** position and size in % of the box */
  left: number
  top: number
  size: number
  /** resting tilt (deg) and 3D turn (deg) */
  tilt: number
  turn: number
  duration: number
  delay: number
}

// Walt-like composition: one big coin left of centre, others cropped by the
// edges for depth. Generic glyphs only ($, a bolt for "no gas", a send arrow):
// never the Tether, TRON, TON or Walt marks.
const COINS: Coin[] = [
  { glyph: 'dollar', left: 18, top: 6, size: 50, tilt: -18, turn: 28, duration: 9, delay: 0 },
  { glyph: 'bolt', left: 72, top: 34, size: 40, tilt: 22, turn: -34, duration: 10, delay: -3 },
  { glyph: 'arrow', left: -12, top: 50, size: 36, tilt: 38, turn: 46, duration: 11, delay: -6 },
  { glyph: 'dollar', left: 60, top: 76, size: 30, tilt: -30, turn: -52, duration: 8.5, delay: -2 },
]

const SPARKLES = [
  { left: 78, top: 30, size: 12, delay: 0 },
  { left: 26, top: 66, size: 10, delay: -1.4 },
  { left: 12, top: 8, size: 7, delay: -0.7 },
]

interface WelcomeCoinsProps {
  className?: string
}

/**
 * Welcome hero art for the Telegram-blue HeroSurface: glossy glass-blue coins
 * floating in 3D with lens sparkles, Walt-style. Our own drawing in code (~2 KB, no
 * runtime). Colours derive from the Telegram accent (--ds-accent = button_color),
 * so a custom Telegram theme recolours them. Calm: slow sway, no bounce; loops
 * pause off screen and stop under prefers-reduced-motion. Decorative.
 * Fills its box: give it a size (e.g. `aspect-square w-full`).
 */
export function WelcomeCoins({ className }: WelcomeCoinsProps) {
  const pauseRef = useOffscreenPause<HTMLDivElement>()
  return (
    <div ref={pauseRef} aria-hidden className={cn('relative', className)} style={{ perspective: 900 }}>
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
            '--ill-lift': '-8px',
            'animationDuration': `${c.duration}s`,
            'animationDelay': `${c.delay}s`,
          } as CSSProperties}
        >
          <div
            className="ill-spin3d size-full"
            style={{
              '--ill-turn': `${c.turn}deg`,
              'animationDuration': `${c.duration * 1.2}s`,
              'animationDelay': `${c.delay}s`,
              'transformStyle': 'preserve-3d',
            } as CSSProperties}
          >
            <CoinSvg glyph={c.glyph} />
          </div>
        </div>
      ))}
      {SPARKLES.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className="ill-twinkle absolute overflow-visible"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: `${s.size}%`, animationDelay: `${s.delay}s`, animationDuration: '3.2s' }}
        >
          <circle cx="12" cy="12" r="5" fill="#ffffff" opacity="0.5" style={{ filter: 'blur(2px)' }} />
          <path d="M12 0 C12.6 9 15 11.4 24 12 C15 12.6 12.6 15 12 24 C11.4 15 9 12.6 0 12 C9 11.4 11.4 9 12 0 Z" fill="#ffffff" />
        </svg>
      ))}
    </div>
  )
}

const ACCENT = 'var(--ds-accent)'
const mix = (pct: number, other = '#ffffff') => `color-mix(in srgb, ${ACCENT} ${pct}%, ${other})`

function CoinSvg({ glyph }: { glyph: Glyph }) {
  const id = useId().replace(/:/g, '')
  const face = `face-${id}`
  const rim = `rim-${id}`
  const clip = `clip-${id}`
  // Face 50,46 r40; the rim (thickness) shows below it.
  return (
    <svg viewBox="0 0 100 100" className="size-full overflow-visible">
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" style={{ stopColor: mix(18) }} />
          <stop offset="55%" style={{ stopColor: mix(42) }} />
          <stop offset="100%" style={{ stopColor: mix(70) }} />
        </linearGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" style={{ stopColor: mix(70, '#000') }} />
          <stop offset="50%" style={{ stopColor: mix(85, '#ffffff') }} />
          <stop offset="100%" style={{ stopColor: mix(65, '#000') }} />
        </linearGradient>
        <clipPath id={clip}>
          <circle cx="50" cy="46" r="40" />
        </clipPath>
      </defs>

      {/* Rim (coin thickness) */}
      <circle cx="50" cy="54" r="40" fill={`url(#${rim})`} />
      <g stroke="#ffffff" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round">
        {[118, 132, 146, 160, 174].map((deg) => {
          const a = (deg * Math.PI) / 180
          const x = 50 + 40 * Math.cos(a)
          const y = 54 + 40 * Math.sin(a)
          return <line key={deg} x1={x} y1={y - 3} x2={x} y2={y + 1} />
        })}
      </g>

      {/* Face */}
      <circle cx="50" cy="46" r="40" fill={`url(#${face})`} />
      <circle cx="50" cy="46" r="31" fill="none" stroke={mix(80)} strokeOpacity="0.55" strokeWidth="3" />
      <circle cx="50" cy="46" r="31" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" transform="translate(-0.8 -0.8)" />

      {/* Gloss bands, clipped to the face */}
      <g clipPath={`url(#${clip})`} fill="#ffffff">
        <path d="M18 -4 L38 -4 L-4 70 L-4 34 Z" opacity="0.35" />
        <path d="M46 -4 L54 -4 L4 90 L-4 90 Z" opacity="0.18" />
      </g>

      {/* Embossed glyph: a darker offset, then the light face */}
      <g transform="translate(50 46)">
        <g transform="translate(1.6 1.8)" fill={mix(85, '#000')} opacity="0.45"><GlyphPath glyph={glyph} /></g>
        <g fill="#ffffff" opacity="0.95"><GlyphPath glyph={glyph} /></g>
      </g>

      {/* Edge glint */}
      <path d="M17 34 A36 36 0 0 1 38 11" fill="none" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** Glyphs centred on 0,0 in a ~36 px box. Generic symbols only. */
function GlyphPath({ glyph }: { glyph: Glyph }) {
  if (glyph === 'bolt')
    return <path d="M4 -19 L-11 3 H-1 L-5 19 L11 -4 H1 Z" />
  if (glyph === 'arrow')
    return <path d="M0 -19 L13 -4 H5 V17 H-5 V-4 H-13 Z" transform="rotate(45)" />
  // dollar: an S with a vertical bar, as one filled outline
  return (
    <path d="M-2.4 -20 H2.4 V-15.6 C7.6 -14.8 11 -12 11.8 -7.6 L7 -6.4 C6.4 -9.2 4 -11 0 -11 C-4.6 -11 -6.8 -9.2 -6.8 -6.6 C-6.8 -3.8 -4.4 -2.8 0.6 -1.8 C7.4 -0.4 12 1.8 12 7.6 C12 12.4 8.2 15.6 2.4 16.2 V20 H-2.4 V16.2 C-8.2 15.6 -12 12.4 -12.6 7.4 L-7.8 6.4 C-7.2 9.8 -4.6 11.8 0 11.8 C4.8 11.8 7.2 9.8 7.2 7.4 C7.2 4.6 5 3.6 -0.6 2.4 C-7.4 1 -11.6 -1.4 -11.6 -6.6 C-11.6 -11.4 -8 -14.8 -2.4 -15.6 Z" />
  )
}
