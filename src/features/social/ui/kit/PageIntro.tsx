import type { ReactNode } from 'react'
import type { IllustrationName } from './Illustration'
import { HeroBlock } from '@/shared/ui/walt'
import { Illustration } from './Illustration'

/**
 * Screen intro, Walt hero (ref-16 receive, ref-11 hub): a centred sticker, a bold 28 title
 * and a 17 hint subtitle. `action` goes under the text (empty states, "New check").
 */
export function PageIntro({ illustration, title, lead, action, className, size = 88 }: {
  illustration?: IllustrationName
  title: ReactNode
  lead?: ReactNode
  action?: ReactNode
  className?: string
  size?: 64 | 72 | 88 | 96
}) {
  return (
    <HeroBlock
      className={className}
      media={illustration ? <Illustration name={illustration} size={size} /> : undefined}
      title={<span className="text-balance">{title}</span>}
      subtitle={lead ? <span className="text-balance">{lead}</span> : undefined}
      actions={action}
    />
  )
}
