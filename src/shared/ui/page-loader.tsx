import { Skeleton } from './skeleton'

/**
 * Route fallback while a lazy page loads: a static skeleton in the shape most
 * pages share (a title, a card, rows), never a blank or a "Loading…" text.
 * Telegram Wallet swaps to its skeleton in under 35 ms; so do we.
 */
export function PageLoader() {
  return (
    <div aria-busy="true" className="flex w-full flex-1 flex-col items-center gap-4 pt-6">
      <Skeleton className="size-20 rounded-full" />
      <Skeleton className="h-7 w-3/5 rounded-lg" />
      <Skeleton className="h-5 w-4/5 rounded-lg" />
      <div className="mt-4 flex w-full flex-col gap-2">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    </div>
  )
}
