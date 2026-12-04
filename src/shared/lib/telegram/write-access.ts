import { requestWriteAccess as sdkRequestWriteAccess } from '@tma.js/sdk-react'
import { safe } from './safe'

/** True when this client can ask the user to let the bot message them (Bot API 6.9+). */
export function canRequestWriteAccess(): boolean {
  return safe('requestWriteAccess support', () => sdkRequestWriteAccess.isAvailable()) ?? false
}

/**
 * Asks the user to let the bot message them. Resolves to 'allowed' or another
 * status (the user declined). Throws when the request could not be made.
 */
export async function requestWriteAccess(): Promise<string> {
  return await sdkRequestWriteAccess()
}
