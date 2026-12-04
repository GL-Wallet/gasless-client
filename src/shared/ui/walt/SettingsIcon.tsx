import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

export type SettingsIconColor = 'accent' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'indigo' | 'purple' | 'gray'

const BG: Record<SettingsIconColor, string> = {
  accent: 'var(--tgui--button_color)',
  red: 'var(--ds-tile-red)',
  orange: 'var(--ds-tile-orange)',
  yellow: 'var(--ds-tile-yellow)',
  green: 'var(--ds-tile-green)',
  teal: 'var(--ds-tile-teal)',
  blue: 'var(--ds-tile-blue)',
  indigo: 'var(--ds-tile-indigo)',
  purple: 'var(--ds-tile-purple)',
  gray: 'var(--ds-tile-gray)',
}

/**
 * Walt / Telegram Settings icon: a 30 pt rounded square (radius 7) in a solid colour
 * with an 18 pt white glyph. Decorative: the row title carries the meaning.
 */
export function SettingsIcon({ color = 'accent', children, className }: {
  color?: SettingsIconColor
  /** An 18 pt glyph (lucide icon); it is sized by CSS. */
  children: ReactNode
  className?: string
}) {
  return (
    <span aria-hidden className={cn('walt-settings-icon', className)} style={{ background: BG[color] }}>
      {children}
    </span>
  )
}
