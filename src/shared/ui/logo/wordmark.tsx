import { cn } from '@/shared/lib/utils'
import { Title } from '@telegram-apps/telegram-ui'

/**
 * Gasless wordmark for the welcome hero (Walt puts its wordmark, 20 pt tall,
 * over the title): a bolt mark and the name in TGUI Title 3, in the current
 * text colour at 85%.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 opacity-85', className)}>
      <svg viewBox="0 0 20 20" aria-hidden className="size-5 shrink-0">
        <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.28" />
        <path d="M11.2 3.5 5.6 11h3.6l-.9 5.5 5.9-7.8H10.5l.7-5.2Z" fill="currentColor" />
      </svg>
      <Title level="3" weight="1" Component="span" className="tracking-[-0.01em]">Gasless</Title>
    </span>
  )
}
