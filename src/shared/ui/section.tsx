import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Slot } from '@radix-ui/react-slot'
import { ChevronRight } from 'lucide-react'
import * as React from 'react'

/**
 * Inset grouped list, Telegram/iOS style (spec 005): optional header and
 * footer outside a rounded surface, rows separated by hairlines.
 */
export function Section({
  header,
  footer,
  action,
  children,
  className,
}: {
  header?: ReactNode
  /** Right-aligned header action, e.g. "See all". */
  action?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('w-full', className)}>
      {(header || action) && (
        <div className="flex items-end justify-between px-4 pb-1.5">
          {header && (
            <h2 className="text-footnote font-medium uppercase tracking-wide text-ds-section-header">
              {header}
            </h2>
          )}
          {action}
        </div>
      )}
      <div className="overflow-hidden rounded-xl bg-ds-surface shadow-e1 [&>*+*]:relative [&>*+*]:before:absolute [&>*+*]:before:left-4 [&>*+*]:before:right-0 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:scale-y-50 [&>*+*]:before:bg-ds-separator [&>*+*]:before:content-['']">
        {children}
      </div>
      {footer && (
        <p className="px-4 pt-1.5 text-footnote text-ds-text-secondary">{footer}</p>
      )}
    </section>
  )
}

interface CellProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Leading icon or avatar (24–40 px). */
  before?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  /** Trailing value, switch or badge. */
  after?: ReactNode
  /** Show a chevron: the row navigates. */
  chevron?: boolean
  /** Render as the child element (e.g. a router <Link>). */
  asChild?: boolean
  children?: ReactNode
}

/** One row of a Section. Minimum height 44 px; 56 px with a subtitle. */
export const Cell = React.forwardRef<HTMLElement, CellProps>(
  ({ before, title, subtitle, after, chevron, asChild, className, children, ...props }, ref) => {
    const interactive = chevron || !!props.onClick || asChild
    const content = (
      <>
        {before && <span className="flex shrink-0 items-center">{before}</span>}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body text-ds-text">{title}</span>
          {subtitle && (
            <span className="truncate text-subhead text-ds-text-secondary">{subtitle}</span>
          )}
        </span>
        {after && <span className="flex shrink-0 items-center text-body text-ds-text-secondary">{after}</span>}
        {chevron && <ChevronRight className="size-5 shrink-0 text-ds-text-tertiary" aria-hidden />}
      </>
    )
    const classes = cn(
      'flex w-full items-center gap-3 px-4 text-left',
      subtitle ? 'min-h-14 py-2' : 'min-h-11 py-2.5',
      interactive && 'cursor-pointer transition-colors active:bg-ds-fill',
      className,
    )

    if (asChild) {
      // The child (e.g. <Link>) receives the row classes; its own children are replaced.
      const child = React.Children.only(children) as React.ReactElement<{ children?: ReactNode }>
      return (
        <Slot ref={ref} className={classes} {...props}>
          {React.cloneElement(child, undefined, content)}
        </Slot>
      )
    }

    return (
      <div ref={ref as React.Ref<HTMLDivElement>} role={props.onClick ? 'button' : undefined} tabIndex={props.onClick ? 0 : undefined} className={classes} {...props}>
        {content}
      </div>
    )
  },
)
Cell.displayName = 'Cell'
