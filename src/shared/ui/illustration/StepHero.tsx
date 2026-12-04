import type { ReactNode } from 'react'
import { SPRING, useReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'

/** Page-in: the art settles from 0.9 on a ~300 ms spring, the text fades in 60 ms behind it. */
const ART_IN = { type: 'spring', stiffness: 380, damping: 26, mass: 0.8 } as const
const TEXT_IN = { duration: 0.22, delay: 0.06, ease: [0, 0, 0.2, 1] } as const

/** Art box on centred (intro-type) steps: Walt's step stickers are 112-120 pt. */
export const STEP_ART_SIZE = 112
/** Art box on steps with content under the hero (the passcode keypad): Walt ~90 pt. */
export const STEP_ART_SIZE_SMALL = 92

/**
 * Top block of an onboarding step (Walt pattern, spec 012 round 3): art, a
 * 28/34 bold title (TGUI Title 1) and a 15/20 lead in the hint colour
 * (Subheadline 1), so the title carries the hierarchy. 24 pt from art to
 * title, 10 pt from title to lead. On mount the art springs in from 0.9 and
 * the text fades in 60 ms later (off under reduced motion; `enter={false}`
 * for steps that swap in place). Centred steps sit optically centred between the header
 * and the buttons (Walt's title is at ~51% of the screen), a little lower
 * than the geometric middle of the free space.
 */
export function StepHero({ art, artNode, artSize, playKey, title, lead, center = false, compact = false, enter = true, className, success = false }: {
  /** The moment's sticker (STICKER_FOR key, spec 011). */
  art?: keyof typeof STICKER_FOR
  /** Custom art instead of a sticker (e.g. the Face ID glyph). */
  artNode?: ReactNode
  artSize?: number
  playKey?: number
  /** Title text (or a node that renders text): TGUI Title level 1, the page heading. */
  title: ReactNode
  lead?: ReactNode
  /** Centre the block in the free space (intro-type steps, as in Walt). */
  center?: boolean
  /** Keyboard open: no art, a 22 pt title, so the field stays above the keyboard. */
  compact?: boolean
  /** Page-in motion on mount (default on). */
  enter?: boolean
  className?: string
  /** A success moment (keep-list M6): the art pops in from 0.6 on a spring and plays once, then rests. */
  success?: boolean
}) {
  const reduced = useReducedMotion()
  const animateIn = enter && !reduced
  const size = artSize ?? (center ? STEP_ART_SIZE : STEP_ART_SIZE_SMALL)
  const artEl = artNode ?? (art ? <Sticker name={STICKER_FOR[art]} size={size} playKey={playKey} loop={success ? 'once' : undefined} /> : null)
  return (
    <div
      className={cn(
        'flex flex-none flex-col items-center px-2 text-center',
        center ? 'flex-1 justify-center pt-[clamp(0px,10svh,96px)]' : 'pt-6',
        compact && '!pt-2',
        className,
      )}
    >
      {!compact && artEl && (
        <m.div
          initial={animateIn ? { scale: success ? 0.6 : 0.9 } : false}
          animate={{ scale: 1 }}
          transition={success ? SPRING.pop : ART_IN}
          className={cn(
            'mb-6 flex items-center justify-center',
            // Steps with content under the hero drop the art on short webviews.
            !center && '[@media(max-height:700px)]:hidden',
          )}
          style={{ minHeight: size }}
        >
          {artEl}
        </m.div>
      )}
      <m.div
        initial={animateIn ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={TEXT_IN}
        className="flex flex-col items-center"
      >
        <Title level={compact ? '2' : '1'} weight="1" Component="h1" className="max-w-[18ch] text-balance text-ds-text">
          {title}
        </Title>
        {lead && (
          <Subheadline level="1" Component="div" className={cn('mt-2.5 max-w-[34ch] text-balance text-ds-text-secondary', compact && 'mt-1.5')}>
            {lead}
          </Subheadline>
        )}
      </m.div>
    </div>
  )
}
