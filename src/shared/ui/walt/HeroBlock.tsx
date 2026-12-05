import type { ReactNode } from 'react'
import { Text, Title } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'

/**
 * Walt hero (ref-26 referral, ref-16 receive): a centred sticker or icon, a bold title
 * (28), a subtitle (17) and an actions row. `tone="accent"` is the full-width gradient
 * band with white text; `tone="plain"` keeps the page background and text colours.
 */
export function HeroBlock({ media, title, subtitle, actions, tone = 'plain', titleAs, titleId, className }: {
  media?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  /** Usually an ActionPill plus an ActionRound. */
  actions?: ReactNode
  tone?: 'plain' | 'accent'
  /** Heading element for the title (e.g. 'h1' on a tab's top screen). */
  titleAs?: 'h1' | 'h2'
  titleId?: string
  className?: string
}) {
  const accent = tone === 'accent'
  return (
    <div className={cn('flex flex-col items-center px-4 pb-6 pt-4 text-center', accent && 'walt-hero', className)}>
      {media && <div className="walt-hero__media mb-4 flex items-center justify-center">{media}</div>}
      <Title level="1" weight="1" Component={titleAs} id={titleId} className={cn('walt-hero__title !text-[28px] !leading-[34px]', accent ? '!text-white' : '!text-ds-text')}>{title}</Title>
      {subtitle && (
        <Text className={cn('walt-hero__sub mt-2 block', accent ? '!text-white/85' : '!text-ds-text-secondary')}>{subtitle}</Text>
      )}
      {actions && <div className="walt-hero__actions mt-6 flex w-full items-center gap-3">{actions}</div>}
    </div>
  )
}
