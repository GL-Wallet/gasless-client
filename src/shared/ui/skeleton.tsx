import { cn } from '@/shared/lib/utils'

/**
 * Loading placeholder in the final shape. Static bars, like Telegram Wallet; a
 * calm opacity pulse starts only after 600 ms of waiting. Static under
 * prefers-reduced-motion. Use it in place of "-" or a bare token.
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn(
        'rounded-md bg-ds-fill-strong motion-safe:animate-skeleton-pulse',
        className,
      )}
      {...props}
    />
  )
}

export { Skeleton }
