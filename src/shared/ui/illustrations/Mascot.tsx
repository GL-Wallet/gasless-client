import { m, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

export type MascotMood = 'idle' | 'hide' | 'peek' | 'happy' | 'wave' | 'oops'

interface MascotProps {
  /**
   * idle: blinks. hide: hands over the eyes, head down (passcode entry).
   * peek: one hand slides down (passcode shown). happy: big smile, hands up
   * (success). wave: one hand waves (connect, welcome back). oops: worried
   * mouth (errors that are safe: load or network, never a failed send).
   * The wave plays 3 times, then rests.
   */
  mood?: MascotMood
  size?: number
  className?: string
}

const SPRING = { type: 'spring', stiffness: 420, damping: 22 } as const

interface Pose { x: number, y: number, rotate: number }

// Hand centres per mood. Mitts are drawn around (0, 0).
const HANDS: Record<MascotMood, [Pose, Pose]> = {
  idle: [{ x: 28, y: 112, rotate: 18 }, { x: 132, y: 112, rotate: -18 }],
  hide: [{ x: 60, y: 82, rotate: -10 }, { x: 100, y: 82, rotate: 10 }],
  peek: [{ x: 60, y: 82, rotate: -10 }, { x: 108, y: 104, rotate: 24 }],
  happy: [{ x: 20, y: 58, rotate: -30 }, { x: 140, y: 58, rotate: 30 }],
  wave: [{ x: 28, y: 112, rotate: 18 }, { x: 142, y: 54, rotate: 20 }],
  oops: [{ x: 40, y: 104, rotate: 30 }, { x: 120, y: 104, rotate: -30 }],
}

const MOUTH: Record<MascotMood, string> = {
  idle: 'M71 101 Q80 108 89 101',
  hide: 'M76 106 Q80 102 84 106 Q80 110 76 106',
  peek: 'M74 104 Q80 108 86 104',
  happy: 'M66 98 Q80 118 94 98 Z',
  wave: 'M70 100 Q80 110 90 100',
  oops: 'M70 104 Q75 100 80 104 Q85 108 90 104',
}

/**
 * "Zip", the Gasless mascot: a round charge with a spark on top, drawn in code
 * (our own character, no licence). Colours and outline come from the identity
 * tokens (--mascot-body, --mascot-ink, --mascot-cheek, --mascot-stroke-w) with
 * Telegram fallbacks, so it follows the user's theme. Hands, eyes and mouth move
 * with springs; MotionConfig reducedMotion="user" makes those instant, and the
 * idle float and blink stop under prefers-reduced-motion.
 * Decorative (aria-hidden): the screen's title says what is happening.
 */
export function Mascot({ mood = 'idle', size = 140, className }: MascotProps) {
  const reduced = useReducedMotion()
  const id = useId().replace(/:/g, '')
  const vol = `zip-vol-${id}`
  const body = 'var(--mascot-body, var(--gl-brand, var(--ds-accent)))'
  const ink = 'var(--mascot-ink, var(--gl-ink, #0e110d))'
  // Hands are a shade darker than the body, so they read as hands over the face.
  const hand = `color-mix(in srgb, ${body} 72%, ${ink})`
  const outline = { stroke: ink, strokeWidth: 'var(--mascot-stroke-w, 3.5)' }
  const covered = mood === 'hide' || mood === 'peek'
  const [left, right] = HANDS[mood]
  const pauseRef = useOffscreenPause<SVGSVGElement>()

  return (
    <svg ref={pauseRef} aria-hidden width={size} height={size} viewBox="0 0 160 160" className={className} style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id={vol} cx="38%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </radialGradient>
      </defs>
      <ellipse cx="80" cy="150" rx="34" ry="5" fill="var(--ds-text)" opacity="0.1" />
      <g className="ill-float">
        {/* Head tilts down a little while hiding. */}
        <m.g initial={false} animate={{ rotate: covered ? 4 : mood === 'oops' ? -4 : 0, y: covered ? 3 : 0 }} transition={SPRING} style={{ transformOrigin: '80px 140px' }}>
          {/* Spark on top: the "charge" (energy without gas). */}
          <path d="M80 14 L86 32 L102 26 L90 40 L80 40 L70 40 L58 26 L74 32 Z" fill={body} style={outline} strokeLinejoin="round" />
          <ellipse cx="62" cy="140" rx="12" ry="7" fill={ink} />
          <ellipse cx="98" cy="140" rx="12" ry="7" fill={ink} />
          <path d="M80 36 C118 36 136 54 136 90 C136 124 116 142 80 142 C44 142 24 124 24 90 C24 54 42 36 80 36 Z" fill={body} style={outline} />
          <path d="M80 36 C118 36 136 54 136 90 C136 124 116 142 80 142 C44 142 24 124 24 90 C24 54 42 36 80 36 Z" fill={`url(#${vol})`} />
          <ellipse cx="60" cy="56" rx="15" ry="7" fill="#ffffff" opacity="0.4" transform="rotate(-20 60 56)" />
          <ellipse cx="48" cy="102" rx="8" ry="5" fill="var(--mascot-cheek, #ff6b4a)" opacity="0.5" />
          <ellipse cx="112" cy="102" rx="8" ry="5" fill="var(--mascot-cheek, #ff6b4a)" opacity="0.5" />

          {/* Eyes: blink in idle (CSS, pauses off screen), squint shut while hiding, curve when happy. */}
          {[60, 100].map(cx => (
            <m.g
              key={cx}
              style={{ transformOrigin: `${cx}px 84px` }}
              initial={false}
              animate={{ scaleY: covered ? 0.12 : mood === 'happy' ? 0.5 : 1 }}
              transition={SPRING}
            >
              <g className={mood === 'idle' ? 'ill-blink' : undefined}>
                <ellipse cx={cx} cy="84" rx="8" ry="10" fill={ink} />
                <circle cx={cx + 3} cy="80" r="3" fill="#ffffff" />
              </g>
            </m.g>
          ))}

          <m.path d={MOUTH[mood]} fill={mood === 'happy' ? ink : 'none'} stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ d: MOUTH[mood] }} transition={SPRING} />

          {/* Mitts, 1.3x the eye width so they cover eyes and brow. */}
          {[left, right].map((h, i) => (
            <m.g
              key={i === 0 ? 'left' : 'right'}
              initial={false}
              animate={mood === 'wave' && i === 1 && !reduced
                ? { x: h.x, y: h.y, rotate: [h.rotate, h.rotate - 25, h.rotate] }
                : { x: h.x, y: h.y, rotate: h.rotate }}
              transition={mood === 'wave' && i === 1 && !reduced ? { ...SPRING, rotate: { duration: 0.9, repeat: 2, repeatDelay: 0.6 } } : SPRING}
            >
              <ellipse cx="0" cy="0" rx="20" ry="16" fill={hand} style={outline} />
              <path d="M-8 -12 L-8 -3 M0 -15 L0 -5 M8 -12 L8 -3" stroke={ink} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
            </m.g>
          ))}
        </m.g>
      </g>
    </svg>
  )
}
