import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

/**
 * 40 pt rounded icon tile for a Cell's `before` slot (Telegram Settings
 * style): a white glyph on a filled square. TGUI's IconContainer is 28 pt.
 */
export function IconTile({ children, tone = 'accent', className }: {
  children: ReactNode
  tone?: 'accent' | 'green'
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-[11px] text-white [&_svg]:size-[22px]',
        tone === 'accent' ? 'bg-ds-accent' : 'bg-ds-success-fill',
        className,
      )}
    >
      {children}
    </span>
  )
}
