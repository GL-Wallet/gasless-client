import type { ImportResult } from './useImportWallet'
import { deriveAddress, readWalletArchive, tryDecrypt, VaultError } from '@/entities/wallet'
import { getHashedPasscode, useAuthStore, writePasscodeHashStrict } from '@/kernel/auth'
import { readPasscodeHashStrict } from '@/kernel/auth/utils/readStoredPasscode'
import { importWithPasscode } from './useImportWallet'

/**
 * The phrase of an archived wallet (kept by sign-out or a re-encryption),
 * opened with a passcode it was saved with; it must derive `address`.
 * Null when `code` opens none of its archived blobs. Reads only.
 */
export async function openArchivedWallet(address: string, code: string): Promise<string | null> {
  const blobs = await readWalletArchive(address)
  for (const blob of [...blobs].reverse()) {
    const phrase = tryDecrypt(blob, code)
    if (phrase !== null && await deriveAddress(phrase) === address)
      return phrase
  }
  return null
}

/**
 * "Restore a previous wallet": opens the archived phrase with its old
 * passcode, then imports it.
 * - No app passcode yet (after sign-out): the old passcode becomes the app
 *   passcode (its hash is written strictly first; storage is re-read so an
 *   existing hash is never replaced).
 * - A passcode exists: the unlocked session passcode, verified as for any import.
 * The archive itself is never changed. Throws VaultError with nothing written.
 */
export async function restoreArchivedWallet(address: string, code: string): Promise<ImportResult> {
  const phrase = await openArchivedWallet(address, code)
  if (phrase === null)
    throw new VaultError('WRONG_PASSCODE')

  const auth = useAuthStore.getState()
  let passcode = auth.passcode
  if (auth.passcodeRead === 'none') {
    const stored = await readPasscodeHashStrict()
    if (stored !== null) {
      // Another session set one meanwhile: never write over it.
      useAuthStore.getState().set({ passcodeRead: 'found', hashedPasscode: stored, requiresSetup: false })
      throw new VaultError('NO_HASH')
    }
    await writePasscodeHashStrict(code)
    useAuthStore.getState().set({ passcode: code, hashedPasscode: getHashedPasscode(code), passcodeRead: 'found', requiresSetup: false, isAuthenticated: true })
    passcode = code
  }
  if (!passcode)
    throw new VaultError('NO_HASH')
  return importWithPasscode(phrase, passcode)
}
