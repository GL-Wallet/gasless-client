/** Text of the staging pill (build-time `VITE_STAGING_BADGE`); empty on production builds. */
export function stagingBadgeText(): string {
  return (import.meta.env.VITE_STAGING_BADGE ?? '').trim()
}

/** A staging build (on any network) never reports to the production Sentry project. */
export function isStagingBuild(): boolean {
  return stagingBadgeText() !== ''
}
