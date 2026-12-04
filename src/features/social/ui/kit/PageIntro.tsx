import type { ReactNode } from 'react'
import type { IllustrationName } from './Illustration'
import { cn } from '@/shared/lib/utils'
import { Placeholder } from '@telegram-apps/telegram-ui'
import { Illustration } from './Illustration'

/**
 * Screen intro (Walt, TGUI-FIRST): a TGUI Placeholder with the illustration
 * (sticker) slot, one title and one short line. `action` goes under the text
 * for empty states ("New check").
 */
export function PageIntro({ illustration, title, lead, action, className, size = 80 }: {
  illustration?: IllustrationName
  title: ReactNode
  lead?: ReactNode
  action?: ReactNode
  className?: string
  size?: 64 | 80 | 96
}) {
  return (
    <Placeholder
      className={cn('!px-4 !py-2 [&_*]:text-balance', className)}
      header={title}
      description={lead ? <span className="text-ds-text-secondary">{lead}</span> : undefined}
      action={action}
    >
      {illustration && <Illustration name={illustration} size={size} />}
    </Placeholder>
  )
}
