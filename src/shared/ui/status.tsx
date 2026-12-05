import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export type StatusTone = 'info' | 'success' | 'warning' | 'danger'

const tones: Record<StatusTone, { box: string, icon: string, Icon: LucideIcon }> = {
  info: { box: 'bg-ds-accent-tint', icon: 'text-ds-link', Icon: Info },
  success: { box: 'bg-ds-success-bg', icon: 'text-ds-success', Icon: CheckCircle2 },
  warning: { box: 'bg-ds-warning-bg', icon: 'text-ds-warning', Icon: AlertTriangle },
  danger: { box: 'bg-ds-danger-bg', icon: 'text-ds-danger', Icon: XCircle },
}

/**
 * Inline status message (spec 005): icon + title + text on a tint, AA contrast
 * in both themes. Tone is never carried by colour alone (icon and words too).
 */
export function InlineStatus({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: StatusTone
  title?: ReactNode
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const t = tones[tone]
  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-xl px-4 py-3', t.box, className)}
    >
      <t.Icon className={cn('mt-0.5 size-5 shrink-0', t.icon)} aria-hidden />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className={cn('text-subhead font-semibold', tone === 'info' ? 'text-ds-text' : t.icon)}>{title}</p>}
        {children && <div className="text-subhead text-ds-text">{children}</div>}
        {action && <div className="pt-1.5">{action}</div>}
      </div>
    </div>
  )
}

/** Empty state: icon, one line on what is missing, one on what to do, and an action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-6 text-center', className)}>
      {Icon && (
        <span className="mb-3 flex size-14 items-center justify-center rounded-full bg-ds-accent-tint">
          <Icon className="size-7 text-ds-link" aria-hidden />
        </span>
      )}
      <p className="text-headline text-ds-text">{title}</p>
      {description && <p className="mt-1 text-subhead text-ds-text-secondary">{description}</p>}
      {action && <div className="mt-4 w-full">{action}</div>}
    </div>
  )
}
