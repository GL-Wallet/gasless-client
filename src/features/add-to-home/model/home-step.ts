import type { HomeScreenState } from '@/shared/lib/telegram/home-screen'

/**
 * The "Add to Home Screen" setup step for a home screen status: offered only
 * when the client can add a shortcut and it is not there yet ('missed'),
 * shown done once added, hidden everywhere else (unsupported client, old
 * Bot API, status unknown or still loading).
 */
export function addToHomeStep(status: HomeScreenState | 'loading'): 'offer' | 'done' | null {
  if (status === 'missed')
    return 'offer'
  if (status === 'added')
    return 'done'
  return null
}

/**
 * Whether the setup checklist is the moment right after creating or importing
 * a wallet (it was opened by that flow, not from Home), so the one-time
 * "Open Gasless in one tap" sheet may open there.
 */
export function isFreshSetup(source: string | null): boolean {
  return source === 'post_create' || source === 'post_import'
}
