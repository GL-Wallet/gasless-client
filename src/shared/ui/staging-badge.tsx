import { stagingBadgeText } from '@/shared/lib/staging'

/**
 * Staging builds only (`VITE_STAGING_BADGE`, e.g. "β"): a tiny, subtle dot in the top-right
 * corner, so a staging build is recognisable without shouting. Renders nothing when unset.
 */
export function StagingBadge({ text }: { text?: string }) {
  const label = text ?? stagingBadgeText()
  if (!label)
    return null
  return (
    <div
      aria-hidden
      data-testid="staging-badge"
      // kit-exception: a build marker that floats over every route; fixed, so it never shifts layout
      className="pointer-events-none fixed right-1.5 z-[9999] flex size-3.5 items-center justify-center rounded-full bg-amber-400/70 text-[9px] font-semibold leading-none text-black/80"
      style={{ top: 'calc(var(--ds-safe-top, 0px) + var(--ds-content-safe-top, 0px) + 4px)' }}
    >
      {label}
    </div>
  )
}
