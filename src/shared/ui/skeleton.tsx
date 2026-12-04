import { cn } from '@/shared/lib/utils'

/**
 * Loading placeholder with a shimmer sweep (transform only, 60 fps).
 * Static under prefers-reduced-motion. Use it in place of "-" or a bare token.
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden rounded-md bg-ds-fill-strong',
        'motion-safe:after:absolute motion-safe:after:inset-0 motion-safe:after:-translate-x-full motion-safe:after:animate-shimmer-x motion-safe:after:bg-gradient-to-r motion-safe:after:from-transparent motion-safe:after:via-white/25 motion-safe:after:to-transparent motion-safe:after:content-[""] dark:motion-safe:after:via-white/10',
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
