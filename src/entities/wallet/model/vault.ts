import type { MnemonicWallet, Wallet } from './types'
import { getHashedPasscode } from '@/kernel/auth/utils/getHashedPasscode'
import { tronService } from '@/kernel/tron'
import { decrypt, encrypt } from '@/shared/lib/crypto-js'
import { isMnemonicWallet } from './types'

/**
 * One app passcode encrypts every in-app wallet's recovery phrase. These
 * helpers never write anything: they only decrypt, encrypt and check, so a
 * caller can prepare every change, verify it, and only then persist it.
 */

/** 12 to 24 lowercase words: what a decrypted phrase looks like (a wrong key gives bytes or ''). */
const PHRASE = /^[a-z]+(?: [a-z]+){11,23}$/

/** The phrase in `blob`, or null when `passcode` is not the one it was encrypted with. */
export function tryDecrypt(blob: string | undefined, passcode: string): string | null {
  if (!blob || !passcode)
    return null
  try {
    const phrase = decrypt(blob, passcode)
    return PHRASE.test(phrase) ? phrase : null
  }
  catch {
    // Wrong key: CryptoJS throws "Malformed UTF-8 data". Never log the input.
    return null
  }
}

/** Address the phrase derives (the wallet's identity). */
export function deriveAddress(phrase: string): string | null {
  try {
    return tronService.restoreWallet(phrase).address ?? null
  }
  catch {
    return null
  }
}

/** Encrypts `phrase` and proves the blob decrypts back to it with `passcode` before returning it. */
export function encryptVerified(phrase: string, passcode: string): string {
  const blob = encrypt(phrase, passcode)
  if (tryDecrypt(blob, passcode) !== phrase)
    throw new VaultError('ROUND_TRIP_FAILED')
  return blob
}

export type VaultErrorCode =
  /** The passcode does not match the stored hash. */
  | 'WRONG_PASSCODE'
  /** There is no stored hash to check against (not read, or unreadable). */
  | 'NO_HASH'
  /** The passcode matches the hash but opens none of the existing wallets. */
  | 'WALLETS_LOCKED'
  /** A freshly encrypted blob did not decrypt back to the same phrase. */
  | 'ROUND_TRIP_FAILED'
  /** The phrase does not derive this wallet's address. */
  | 'WRONG_WALLET'

export class VaultError extends Error {
  constructor(readonly code: VaultErrorCode) {
    super(`Wallet vault: ${code}`)
    this.name = 'VaultError'
  }
}

/** Wallets whose phrase lives in the app (encrypted with a passcode). */
export function mnemonicWallets(wallets: Wallet[]): MnemonicWallet[] {
  return wallets.filter(isMnemonicWallet)
}

/**
 * Before a new phrase is encrypted with `passcode` (adding a wallet), the
 * passcode must be the app's one: it matches the stored hash AND opens at
 * least one existing in-app wallet (when there is one). Throws VaultError.
 */
export function assertAppPasscode(passcode: string | null | undefined, hash: string | null | undefined, wallets: Wallet[]): string {
  if (!hash)
    throw new VaultError('NO_HASH')
  if (!passcode || getHashedPasscode(passcode) !== hash)
    throw new VaultError('WRONG_PASSCODE')
  const existing = mnemonicWallets(wallets)
  if (existing.length && !existing.some(w => tryDecrypt(w.encryptedMnemonic, passcode) !== null))
    throw new VaultError('WALLETS_LOCKED')
  return passcode
}

/**
 * In-app wallets the passcode does not open: encrypted with a previous
 * passcode (an older build set a new passcode without re-encrypting them).
 * They are kept as they are and offered "Unlock with old passcode".
 */
export function lockedWalletAddresses(wallets: Wallet[], passcode: string | null | undefined): string[] {
  if (!passcode)
    return []
  return mnemonicWallets(wallets)
    .filter(w => tryDecrypt(w.encryptedMnemonic, passcode) === null)
    .map(w => w.address)
}

/** The new encrypted phrase of one wallet; the blob it replaces is kept in `previousEncryptedMnemonics`. */
export interface Rekey {
  address: string
  encryptedMnemonic: string
  previousEncryptedMnemonics: string[]
}

function rekeyed(wallet: MnemonicWallet, phrase: string, passcode: string): Rekey {
  const encryptedMnemonic = encryptVerified(phrase, passcode)
  return {
    address: wallet.address,
    encryptedMnemonic,
    // Additive: the old blob is never dropped.
    previousEncryptedMnemonics: [...(wallet.previousEncryptedMnemonics ?? []), wallet.encryptedMnemonic],
  }
}

/**
 * Passcode change: every wallet `oldPasscode` opens is re-encrypted with
 * `newPasscode` and verified by a round trip. Wallets it does not open (already
 * locked with an even older passcode) are left untouched. Nothing is written
 * here; any failure throws before the caller writes anything.
 */
export function planPasscodeChange(wallets: Wallet[], oldPasscode: string, newPasscode: string): Rekey[] {
  const plan: Rekey[] = []
  for (const wallet of mnemonicWallets(wallets)) {
    const phrase = tryDecrypt(wallet.encryptedMnemonic, oldPasscode)
    if (phrase === null)
      continue
    plan.push(rekeyed(wallet, phrase, newPasscode))
  }
  return plan
}

/**
 * Recovery of a wallet locked with a previous passcode: `oldPasscode` is tried
 * on its current blob and on every blob it kept; the phrase must derive the
 * wallet's own address. Then it is re-encrypted with the current passcode
 * (round trip verified). Returns null when `oldPasscode` opens nothing.
 */
export function planUnlockWithOldPasscode(wallet: MnemonicWallet, oldPasscode: string, currentPasscode: string): Rekey | null {
  const blobs = [wallet.encryptedMnemonic, ...[...(wallet.previousEncryptedMnemonics ?? [])].reverse()]
  for (const blob of blobs) {
    const phrase = tryDecrypt(blob, oldPasscode)
    if (phrase === null)
      continue
    if (deriveAddress(phrase) !== wallet.address)
      throw new VaultError('WRONG_WALLET')
    return rekeyed(wallet, phrase, currentPasscode)
  }
  return null
}

/** Recovery with the 12 words: the phrase must derive this wallet's address. */
export function planRestoreWithPhrase(wallet: MnemonicWallet, phrase: string, currentPasscode: string): Rekey {
  if (deriveAddress(phrase) !== wallet.address)
    throw new VaultError('WRONG_WALLET')
  return rekeyed(wallet, phrase, currentPasscode)
}
