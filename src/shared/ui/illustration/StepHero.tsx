import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Placeholder, Title } from '@telegram-apps/telegram-ui'

/** Edge of the art box on onboarding steps: one size, one top offset, so steps line up. */
export const STEP_ART_SIZE = 120

/**
 * Top block of an onboarding step, on TGUI `Placeholder` (TGUI-FIRST.md):
 * art slot, a large title in text colour, one lead line in hint colour.
 * The art box is the same size on every step, so moving between steps only
 * changes the art and the words.
 */
export function StepHero({ art, playKey, title, lead, center = false, compact = false, className }: {
  /** The moment's sticker (STICKER_FOR key, spec 011). */
  art: keyof typeof STICKER_FOR
  playKey?: number
  /** Title text (or a node that renders text): set as TGUI Title level 1, the page heading. */
  title: ReactNode
  /** Lead text; Placeholder shows it in hint colour. */
  lead?: ReactNode
  /**
   * Centre the block in the free space (intro-style steps with nothing else
   * on screen, as in Walt). Steps of the same shape then line up too.
   */
  center?: boolean
  /** Smaller art on short screens (< 800 px tall), for steps with a lot below the hero. */
  compact?: boolean
  className?: string
}) {
  return (
    <Placeholder
      className={cn(
        '!gap-5 !px-2 !pb-0 [&_dd]:mx-auto [&_dd]:max-w-[32ch] [&_dl]:m-0 [&_dt]:text-balance',
        center ? 'flex-1 !py-0' : '!pt-[clamp(0.5rem,4svh,2.5rem)]',
        compact && '[@media(max-height:800px)]:!gap-3 [@media(max-height:800px)]:[&_img]:!size-[72px] [@media(max-height:800px)]:[&_[aria-hidden]:has(>img)]:!size-[72px]',
        className,
      )}
      header={<Title level="1" weight="1" Component="h1" className="text-ds-text">{title}</Title>}
      description={lead}
    >
      <Sticker name={STICKER_FOR[art]} size={STEP_ART_SIZE} playKey={playKey} />
    </Placeholder>
  )
}
