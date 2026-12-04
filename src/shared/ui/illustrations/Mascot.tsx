import { m, useReducedMotion } from 'motion/react'
import './illustrations.css'

export type MascotMood = 'idle' | 'hide' | 'peek' | 'happy' | 'oops'

interface MascotProps {
  /**
   * idle: blinks. hide: both hands over the eyes (passcode entry).
   * peek: one hand slides down (passcode shown / wrong attempt).
   * happy: big smile, hands up. oops: worried mouth (errors that are safe).
   */
  mood?: MascotMood
  size?: number
  className?: string
}

const SPRING = { type: 'spring', stiffness: 420, damping: 22 } as const

/**
 * "Zip", the Gasless mascot: a round charge with a spark on top, drawn in code
 * (our own character, no licence). Colours come from the brand tokens
 * (--mascot-body/--mascot-ink, set per identity in the showcase) with Telegram
 * fallbacks, so it follows the user's theme. Hands and mouth move with springs;
 * MotionConfig reducedMotion="user" turns those into instant changes, and the
 * idle float stops under prefers-reduced-motion.
 * Decorative (aria-hidden): the screen's title says what is happening.
 */
export function Mascot({ mood = 'idle', size = 140, className }: MascotProps) {
  const reduced = useReducedMotion()
  const body = 'var(--mascot-body, var(--gl-brand, var(--ds-accent)))'
  const ink = 'var(--mascot-ink, var(--gl-ink, #0e110d))'
  const hand = 'var(--mascot-hand, var(--mascot-body, var(--gl-brand, var(--ds-accent))))'

  // Hand positions (centre of each mitt) per mood.
  const left = mood === 'hide' || mood === 'peek'
    ? { x: 61, y: 80, rotate: -12 }
    : mood === 'happy' ? { x: 22, y: 60, rotate: -30 } : { x: 30, y: 112, rotate: 18 }
  const right = mood === 'hide'
    ? { x: 99, y: 80, rotate: 12 }
    : mood === 'peek' ? { x: 104, y: 98, rotate: 26 } : mood === 'happy' ? { x: 138, y: 60, rotate: 30 } : { x: 130, y: 112, rotate: -18 }

  const mouth = {
    idle: 'M71 101 Q80 108 89 101',
    hide: 'M76 103 Q80 99 84 103 Q80 107 76 103',
    peek: 'M74 102 Q80 106 86 102',
    happy: 'M66 98 Q80 118 94 98 Z',
    oops: 'M70 104 Q75 100 80 104 Q85 108 90 104',
  }[mood]

  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 160 160" className={className} style={{ overflow: 'visible' }}>
      <ellipse cx="80" cy="150" rx="34" ry="5" fill="var(--ds-text)" opacity="0.1" />
      <g className="ill-float">
        {/* Spark on top: the "charge" (Gasless: energy without gas). */}
        <path d="M80 14 L86 32 L102 26 L90 40 L80 40 L70 40 L58 26 L74 32 Z" fill={body} stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        {/* Feet */}
        <ellipse cx="62" cy="140" rx="12" ry="7" fill={ink} />
        <ellipse cx="98" cy="140" rx="12" ry="7" fill={ink} />
        {/* Body: a soft squircle */}
        <path d="M80 36 C118 36 136 54 136 90 C136 124 116 142 80 142 C44 142 24 124 24 90 C24 54 42 36 80 36 Z" fill={body} stroke={ink} strokeWidth="3.5" />
        {/* Belly highlight */}
        <ellipse cx="62" cy="58" rx="16" ry="8" fill="#ffffff" opacity="0.35" transform="rotate(-20 62 58)" />
        {/* Cheeks */}
        <ellipse cx="50" cy="100" rx="8" ry="5" fill="#ff7ac6" opacity="0.45" />
        <ellipse cx="110" cy="100" rx="8" ry="5" fill="#ff7ac6" opacity="0.45" />

        {/* Eyes, blinking in idle */}
        {[61, 99].map(cx => (
          <m.g
            key={cx}
            style={{ transformOrigin: `${cx}px 82px` }}
            animate={mood === 'idle' && !reduced ? { scaleY: [1, 1, 0.1, 1] } : { scaleY: mood === 'happy' ? 0.55 : 1 }}
            transition={mood === 'idle' && !reduced ? { duration: 4, times: [0, 0.92, 0.96, 1], repeat: Infinity } : SPRING}
          >
            <ellipse cx={cx} cy="82" rx="8" ry="10" fill={ink} />
            <circle cx={cx + 3} cy="78" r="3" fill="#ffffff" />
          </m.g>
        ))}

        <m.path d={mouth} fill={mood === 'happy' ? ink : 'none'} stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ d: mouth }} transition={SPRING} />

        {/* Hands (mitts) */}
        {[left, right].map((h, i) => (
          <m.g key={i} initial={false} animate={{ x: h.x, y: h.y, rotate: h.rotate }} transition={SPRING}>
            <ellipse cx="0" cy="0" rx="15" ry="12" fill={hand} stroke={ink} strokeWidth="3.5" />
            <path d="M-6 -9 L-6 -2 M0 -11 L0 -3 M6 -9 L6 -2" stroke={ink} strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
          </m.g>
        ))}
      </g>
    </svg>
  )
}
