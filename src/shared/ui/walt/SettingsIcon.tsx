import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

export type SettingsIconColor = 'accent' | 'danger' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'indigo' | 'purple' | 'gray'

const BG: Record<SettingsIconColor, string> = {
  accent: 'var(--tgui--button_color)',
  danger: 'var(--ds-danger-solid)',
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
 * Walt / Telegram icon tile: a rounded square in a solid tile colour with a
 * white glyph (Walt ref-38). Decorative: the row title carries the meaning.
 *
 * The ONE icon tile in the app. Settings and More rows, the Rewards tiles, the
 * Payroll and checks rows, the warning notes and the onboarding choice cards all
 * render this. It used to be this component plus `shared/ui/icon-tile`'s
 * `IconTile` (TGUI IconContainer), which gave the same kind of row two radii and
 * two glyph weights; `.walt-settings-icon` also drives the Section divider inset
 * in walt.css, which the other one did not.
 */
export function SettingsIcon({ color = 'accent', size = 'm', children, className }: {
  color?: SettingsIconColor
  /** 'm': 30 pt settings/-row tile (default); 'l': 40 pt choice-card tile. */
  size?: 'm' | 'l'
  /** An 18 pt glyph (lucide icon); it is sized by CSS. */
  children: ReactNode
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'walt-settings-icon',
        // Literal classes so Tailwind sees them; '!' because .walt-settings-icon sets type size and radius.
        size === 'l' && '!size-10 !rounded-[11px] [&_svg]:!size-[22px]',
        className,
      )}
      style={{ background: BG[color] }}
    >
      {children}
    </span>
  )
}
