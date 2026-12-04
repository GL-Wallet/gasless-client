import { stagingBadgeText } from '@/shared/lib/staging'

/**
 * Staging builds only (`VITE_STAGING_BADGE`): a small fixed pill on every screen so a
 * staging build on mainnet is never mistaken for production. Renders nothing when unset.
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
      className="pointer-events-none fixed inset-x-0 z-[9999] flex justify-center"
      style={{ top: 'calc(var(--ds-safe-top, 0px) + var(--ds-content-safe-top, 0px) + 2px)' }}
    >
      <span className="whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-semibold leading-tight text-black shadow-sm">
        {label}
      </span>
    </div>
  )
}
