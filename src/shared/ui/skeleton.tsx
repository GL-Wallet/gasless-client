import { cn } from '@/shared/lib/utils'

/** Placeholder for content that is loading. Pulse is off under reduced motion. */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn('motion-safe:animate-pulse rounded-md bg-ds-fill-strong', className)}
      {...props}
    />
  )
}

export { Skeleton }
