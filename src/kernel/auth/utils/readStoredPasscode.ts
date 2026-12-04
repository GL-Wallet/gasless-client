import { cloudStorageService } from '@/kernel/cloud-storage'
import { withTimeout } from '@/shared/lib/net/with-timeout'

import { AUTH_STORAGE_KEY } from '../constants'

const ATTEMPTS = 3
/** CloudStorage answers in well under a second; a silent client must not leave the state unknown. */
const READ_TIMEOUT_MS = 8_000

export type StoredPasscode =
  | { state: 'found', hash: string }
  | { state: 'none' }
  /** Storage could not be read: the hash may exist. Never treat as "none". */
  | { state: 'unreadable' }

/**
 * Reads the stored passcode hash, telling "no passcode yet" apart from "could
 * not read". A read error used to look like "no passcode", which sent an
 * existing user to passcode setup and overwrote the hash their phrase is
 * encrypted under. Retries with backoff before giving up.
 */
export async function readStoredPasscode(
  read: () => Promise<string | null> = () => cloudStorageService.getStrict<string>(AUTH_STORAGE_KEY),
  wait: (ms: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms)),
): Promise<StoredPasscode> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const hash = await withTimeout(read(), READ_TIMEOUT_MS)
      return typeof hash === 'string' && hash ? { state: 'found', hash } : { state: 'none' }
    }
    catch (error) {
      console.error('Error retrieving passcode:', (error as Error | null)?.name ?? 'Error')
      if (attempt < ATTEMPTS - 1)
        await wait(400 * 2 ** attempt)
    }
  }
  return { state: 'unreadable' }
}
