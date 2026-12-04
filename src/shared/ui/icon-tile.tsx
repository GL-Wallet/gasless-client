import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

/**
 * 40 pt rounded icon tile for a Cell's `before` slot (Telegram Settings and
 * Walt's deposit-method rows): a white glyph on a 10 pt-radius square with a
 * soft top-to-bottom gradient (lighter top) and a 1 px inner top highlight,
 * so it reads as a lit tile, not a flat swatch. TGUI's IconContainer is 28 pt.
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
        'flex size-10 shrink-0 items-center justify-center rounded-[10px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22)] [&_svg]:size-[22px]',
        tone === 'accent' ? 'gl-tile--accent' : 'gl-tile--green',
        className,
      )}
    >
      {children}
    </span>
  )
}
