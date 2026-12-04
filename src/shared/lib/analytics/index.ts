/**
 * Product analytics facade. See docs/specs/002-sprint1-trust-and-first-success.md.
 * Workstream E replaces the body with PostHog; the API stays the same.
 */
export type AnalyticsEvent =
  | 'onboarding_viewed'
  | 'wallet_created'
  | 'wallet_imported'
  | 'seed_backup_confirmed'
  | 'receive_viewed'
  | 'deposit_detected'
  | 'transfer_started'
  | 'transfer_succeeded'
  | 'transfer_failed'
  | 'transfer_outcome_unknown'
  | 'exchange_started'
  | 'exchange_succeeded'
  | 'exchange_failed'
  | 'notifications_prompt_shown'
  | 'notifications_enabled'

export function track(_event: AnalyticsEvent, _props?: Record<string, unknown>): void {}
