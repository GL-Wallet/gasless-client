import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Text, Title } from '@telegram-apps/telegram-ui'

/** Art box on centred (intro-type) steps: Walt's step stickers are 112-120 pt. */
export const STEP_ART_SIZE = 112
/** Art box on steps with content under the hero (the passcode keypad): Walt ~90 pt. */
export const STEP_ART_SIZE_SMALL = 92

/**
 * Top block of an onboarding step (Walt pattern, spec 012 round 2): art, a
 * 28/34 bold title (TGUI Title 1) and a 17 pt lead in the text colour (Walt
 * keeps the lead in primary text, not hint). 28 pt from art to title, 10 pt
 * from title to lead. Centred steps sit optically centred between the header
 * and the buttons (Walt's title is at ~51% of the screen), a little lower
 * than the geometric middle of the free space.
 */
export function StepHero({ art, artNode, artSize, playKey, title, lead, center = false, compact = false, className }: {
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
  className?: string
}) {
  const size = artSize ?? (center ? STEP_ART_SIZE : STEP_ART_SIZE_SMALL)
  const artEl = artNode ?? (art ? <Sticker name={STICKER_FOR[art]} size={size} playKey={playKey} /> : null)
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
        <div
          className={cn(
            'mb-7 flex items-center justify-center',
            // Steps with content under the hero drop the art on short webviews.
            !center && '[@media(max-height:700px)]:hidden',
          )}
          style={{ minHeight: size }}
        >
          {artEl}
        </div>
      )}
      <Title level={compact ? '2' : '1'} weight="1" Component="h1" className="max-w-[18ch] text-balance text-ds-text">
        {title}
      </Title>
      {lead && (
        <Text Component="div" weight="3" className={cn('mt-2.5 max-w-[32ch] text-balance text-ds-text', compact && 'mt-1.5')}>
          {lead}
        </Text>
      )}
    </div>
  )
}
