import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { LargeTitle } from '@telegram-apps/telegram-ui'

/** The hero amount of a screen: TGUI LargeTitle, bold, tabular figures. */
export function Amount({ children, className, tone = 'default', testId }: { children: ReactNode, className?: string, tone?: 'default' | 'success', testId?: string }) {
  return (
    <LargeTitle
      weight="1"
      Component="p"
      data-testid={testId}
      className={cn('tabular tracking-tight', tone === 'success' ? 'text-ds-success' : 'text-ds-text', className)}
    >
      {children}
    </LargeTitle>
  )
}
