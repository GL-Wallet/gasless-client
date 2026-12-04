import type { ReactNode } from 'react'
import { useBalanceHidden } from '@/shared/lib/hide-balance'
import { cn } from '@/shared/lib/utils'

/**
 * Money that follows the "Hide balance" switch: sparse drifting particles (Walt
 * ref-36, `.walt-spoiler`) over the same box, so nothing reflows. Not for forms or confirm screens (users need the
 * numbers there). The real text stays out of the accessibility tree while hidden.
 */
export function HiddenAmount({ children, className }: { children: ReactNode, className?: string }) {
  const hidden = useBalanceHidden()
  if (!hidden)
    return <>{children}</>
  return (
    // The tap belongs to the row (or the balance toggle) around it. The text keeps
    // its box but is invisible, so it works on any surface and nothing reflows.
    <span className={cn('walt-spoiler pointer-events-none', className)}>
      <span aria-hidden className="invisible block">{children}</span>
    </span>
  )
}
