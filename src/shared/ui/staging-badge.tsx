/**
 * The β dot, derived from the deployment instead of a flag (owner 2026-12-05):
 * staging is whatever runs on a Railway host. Production serves the app's own
 * domain, so nothing has to be set, forgotten or leaked into a prod build.
 */
export function StagingBadge() {
  if (typeof window === 'undefined' || !window.location.hostname.endsWith('.up.railway.app'))
    return null
  return (
    <span
      aria-label="Staging build"
      title="Staging build"
      data-testid="staging-badge"
      className="pointer-events-none fixed right-2 z-[5] font-semibold text-[13px] text-ds-text-tertiary"
      style={{ top: 'calc(var(--ds-safe-top) + 2px)' }}
    >
      β
    </span>
  )
}
