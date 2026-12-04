import type { ReactNode } from 'react'
import { useBalanceHidden } from '@/shared/lib/hide-balance'
import { cn } from '@/shared/lib/utils'
import { Spoiler } from '@telegram-apps/telegram-ui'

/**
 * Money that follows the "Hide balance" switch: TGUI Spoiler particles over the
 * same box, so nothing reflows. Not for forms or confirm screens (users need the
 * numbers there). The real text stays out of the accessibility tree while hidden.
 */
export function HiddenAmount({ children, className }: { children: ReactNode, className?: string }) {
  const hidden = useBalanceHidden()
  if (!hidden)
    return <>{children}</>
  return (
    // pointer-events-none: the Spoiler would reveal itself on tap; the tap belongs
    // to the row (or the balance toggle) around it.
    // The particles sit on a transparent layer and the text keeps its box but is
    // invisible, so it works on any surface and nothing reflows.
    <Spoiler visible={false} className={cn('pointer-events-none !inline-block align-middle before:!bg-transparent', className)}>
      <span aria-hidden className="invisible block">{children}</span>
    </Spoiler>
  )
}
