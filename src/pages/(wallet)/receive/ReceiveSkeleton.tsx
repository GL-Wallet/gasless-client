import { Skeleton } from '@/shared/ui/skeleton'

/**
 * Walt ref-14: the Receive page in its final shape while it loads. Token icon,
 * title and two subtitle lines, the address card with its two buttons, the info
 * card, and the "Important to know" bullets.
 */
export function ReceiveSkeleton() {
  return (
    <div aria-hidden className="flex w-full flex-col gap-5">
      <div className="flex flex-col items-center gap-4 pt-6">
        <Skeleton className="size-[72px] rounded-full" />
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-7 w-[200px] rounded-tile" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-52" />
        </div>
      </div>
      <div className="flex flex-col gap-4 rounded-input bg-ds-surface p-4">
        <Skeleton className="h-[120px] w-full rounded-input" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-12 flex-1 rounded-full" />
          <Skeleton className="size-11 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-input bg-ds-surface p-4">
        {[0, 1, 2].map(i => (
          <div key={i} className="flex justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="ml-4 h-4 w-32" />
      <div className="flex flex-col gap-3 rounded-input bg-ds-surface p-4">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-4 w-full" />)}
      </div>
    </div>
  )
}
