import type { Rekey, Wallet } from '@/entities/wallet'
import { deriveAddress, isMnemonicWallet, listArchivedAddresses, planUnlockWithOldPasscode, readStoredOnlyWallets, readWalletArchive, tryDecrypt, useWalletStore } from '@/entities/wallet'
import { getHashedPasscode } from '@/kernel/auth'
import { readPasscodeHashStrict } from '@/kernel/auth/utils/readStoredPasscode'
import { authenticateBiometry, biometryTokenSaved, updateBiometryToken } from '@/shared/hooks/useBiometry'

export interface HealDeps {
  wallets: () => Wallet[]
  storedOnly: () => Promise<Wallet[]>
  archivedAddresses: () => Promise<string[]>
  readArchive: (address: string) => Promise<string[]>
  rekey: (updates: Rekey[]) => Promise<void>
  storedHash: () => Promise<string | null>
  writeToken: (token: string | null) => Promise<boolean | null>
}

const defaults: HealDeps = {
  wallets: () => useWalletStore.getState().addresses,
  storedOnly: () => readStoredOnlyWallets(),
  archivedAddresses: () => listArchivedAddresses(),
  readArchive: address => readWalletArchive(address),
  rekey: updates => useWalletStore.getState().rekeyWallets(updates),
  storedHash: () => readPasscodeHashStrict(),
  writeToken: token => updateBiometryToken(token),
}

/**
 * Replaces the device's biometric token (`stale`: what it held, maybe an
 * OLDER passcode) with `next` (the current passcode, or null to remove it).
 * The old value may be the only copy of a passcode some phrase is still
 * encrypted with, so it is overwritten only when nothing depends on it:
 * - `passcode` must be the stored passcode now (read again, strictly);
 * - every wallet (this session's, ones only another device stored, ones only
 *   in the archive) that the current passcode does not open but `stale` does
 *   is re-encrypted with the current passcode first (old blob archived), and
 *   only this session's wallets can be; any other such wallet keeps the token;
 * - any read error, a phrase for another address, or a failed write keeps it.
 * Returns whether the token was replaced. Never logs either value.
 */
export async function healBiometryToken(stale: string | null, passcode: string, deps: HealDeps = defaults, next: string | null = passcode): Promise<boolean> {
  try {
    if ((await deps.storedHash()) !== getHashedPasscode(passcode))
      return false
    if (stale && stale !== passcode) {
      const inMemory = new Map(deps.wallets().filter(isMnemonicWallet).map(w => [w.address, w]))
      const current = new Map<string, string[]>()
      for (const w of deps.wallets().filter(isMnemonicWallet))
        current.set(w.address, [...(current.get(w.address) ?? []), w.encryptedMnemonic])
      for (const w of (await deps.storedOnly()).filter(isMnemonicWallet))
        current.set(w.address, [...(current.get(w.address) ?? []), w.encryptedMnemonic])
      for (const address of await deps.archivedAddresses()) {
        if (!current.has(address))
          current.set(address, [])
      }
      const plans: Rekey[] = []
      for (const [address, blobs] of current) {
        const archive = await deps.readArchive(address)
        const all = [...blobs, ...archive]
        // The current passcode opens a copy of this phrase: nothing depends on the old one.
        let opensWithCurrent = false
        for (const blob of all) {
          const phrase = tryDecrypt(blob, passcode)
          if (phrase !== null && await deriveAddress(phrase) === address) {
            opensWithCurrent = true
            break
          }
        }
        if (opensWithCurrent)
          continue
        if (!all.some(b => tryDecrypt(b, stale) !== null))
          continue
        const wallet = inMemory.get(address)
        if (!wallet)
          return false
        // Throws on a phrase for another address: the token is kept.
        const plan = await planUnlockWithOldPasscode(wallet, stale, passcode, archive)
        if (!plan)
          return false
        plans.push(plan)
      }
      if (plans.length)
        await deps.rekey(plans)
    }
    return (await deps.writeToken(next)) === true
  }
  catch {
    return false
  }
}

/**
 * The biometry switch: saves (`next` = the passcode) or removes (null) the
 * token. A token already on this device is read first (a biometric prompt)
 * and goes through healBiometryToken, so an older passcode in it is never
 * dropped while a phrase still needs it. False when nothing was changed.
 */
export async function replaceBiometryToken(passcode: string, next: string | null, deps: HealDeps = defaults): Promise<boolean> {
  let stale: string | null = null
  if (await biometryTokenSaved()) {
    const held = await authenticateBiometry()
    if (held.kind === 'token')
      stale = held.token
    else if (held.kind !== 'empty')
      return false
  }
  return healBiometryToken(stale, passcode, deps, next)
}
