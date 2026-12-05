import type { ReactNode } from 'react'
import { IconContainer } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'

export type IconTileTone
  = | 'accent'
    | 'danger'
    | 'red'
    | 'orange'
    | 'yellow'
    | 'green'
    | 'teal'
    | 'blue'
    | 'indigo'
    | 'purple'
    | 'gray'

// Full class names (Tailwind scans for literal strings).
const TONES: Record<IconTileTone, string> = {
  accent: 'bg-ds-accent !text-ds-on-accent',
  danger: 'bg-ds-danger-solid !text-white',
  red: 'bg-ds-tile-red !text-white',
  orange: 'bg-ds-tile-orange !text-white',
  yellow: 'bg-ds-tile-yellow !text-white',
  green: 'bg-ds-tile-green !text-white',
  teal: 'bg-ds-tile-teal !text-white',
  blue: 'bg-ds-tile-blue !text-white',
  indigo: 'bg-ds-tile-indigo !text-white',
  purple: 'bg-ds-tile-purple !text-white',
  gray: 'bg-ds-tile-gray !text-white',
}

/**
 * Telegram Settings icon tile: TGUI IconContainer filled with a tile colour,
 * white glyph (Walt ref-38). Decorative (aria-hidden): the row label carries the meaning.
 */
export function IconTile({ children, tone = 'accent', size = 'm', className }: {
  children: ReactNode
  tone?: IconTileTone
  /** 'm': 30 pt settings tile; 'l': 40 pt choice-card tile (wallet chooser). */
  size?: 'm' | 'l'
  className?: string
}) {
  return (
    <IconContainer
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center',
        size === 'l' ? 'size-10 rounded-[11px] [&_svg]:size-[22px]' : 'size-[30px] rounded-[8px] [&_svg]:size-[18px] [&_svg]:stroke-[2.25]',
        TONES[tone],
        className,
      )}
    >
      {children}
    </IconContainer>
  )
}
