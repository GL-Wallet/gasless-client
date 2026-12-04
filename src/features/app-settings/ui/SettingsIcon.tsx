import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

/** iOS-style settings icon tile: white glyph on a coloured rounded square. */
export function SettingsIcon({ children, tone = 'accent' }: { children: ReactNode, tone?: 'accent' | 'danger' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 items-center justify-center rounded-lg [&_svg]:size-5',
        tone === 'accent' ? 'bg-ds-accent text-ds-on-accent' : 'bg-ds-danger-solid text-white',
      )}
    >
      {children}
    </span>
  )
}
