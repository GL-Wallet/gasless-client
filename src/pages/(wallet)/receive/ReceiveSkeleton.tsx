import { Skeleton } from '@/shared/ui/skeleton'

/**
 * Walt ref-14: the Receive page in its final shape while it loads. Token icon,
 * title and two subtitle lines, the address card with its two buttons, the info
 * card, and the "Important to know" bullets.
 */
export function ReceiveSkeleton() {
  return (
    <div aria-hidden className="flex w-full flex-col gap-5">
      <div className="flex flex-col items-center gap-3 pt-2">
        <Skeleton className="size-[72px] rounded-full" />
        <Skeleton className="h-7 w-56 rounded-lg" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-4 w-52" />
      </div>
      <div className="flex flex-col gap-4 rounded-xl bg-ds-surface p-4">
        <Skeleton className="mx-auto h-4 w-48" />
        <Skeleton className="mx-auto h-4 w-40" />
        <div className="flex gap-3">
          <Skeleton className="h-[50px] flex-1 rounded-xl" />
          <Skeleton className="size-[50px] rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-xl bg-ds-surface p-4">
        {[0, 1, 2].map(i => (
          <div key={i} className="flex justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="ml-4 h-4 w-32" />
      <div className="flex flex-col gap-3 rounded-xl bg-ds-surface p-4">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-4 w-full" />)}
      </div>
    </div>
  )
}
