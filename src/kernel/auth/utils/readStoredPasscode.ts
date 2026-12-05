import { cloudStorageService } from '@/kernel/cloud-storage'
import { withTimeout } from '@/shared/lib/net/with-timeout'

import { AUTH_STORAGE_KEY } from '../constants'

const ATTEMPTS = 3
/** CloudStorage answers in well under a second; a silent client must not leave the state unknown. */
const READ_TIMEOUT_MS = 8_000

export type StoredPasscode
  = | { state: 'found', hash: string }
    | { state: 'none' }
  /** Storage could not be read: the hash may exist. Never treat as "none". */
    | { state: 'unreadable' }

/**
 * Reads the stored passcode hash, telling "no passcode yet" apart from "could
 * not read". A read error used to look like "no passcode", which sent an
 * existing user to passcode setup and overwrote the hash their phrase is
 * encrypted under. Retries with backoff before giving up.
 */
/**
 * The stored hash, strictly: null only when nothing is stored. A value that is
 * neither JSON nor a bare md5 hex is damaged and throws (unreadable), so it is
 * never mistaken for "no passcode" and overwritten by setup.
 */
export async function readPasscodeHashStrict(getItem: (key: string) => Promise<string | null | undefined> = key => cloudStorageService.backend.getItem(key)): Promise<string | null> {
  const raw = await getItem(AUTH_STORAGE_KEY)
  if (raw === null || raw === undefined || raw === '' || raw === 'undefined' || raw === 'null')
    return null
  try {
    const value = JSON.parse(raw) as unknown
    if (typeof value === 'string')
      return value
  }
  catch {}
  if (/^[0-9a-f]{32}$/i.test(raw))
    return raw
  throw new Error('Stored passcode hash is damaged')
}

export async function readStoredPasscode(
  read: () => Promise<string | null> = () => readPasscodeHashStrict(),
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
