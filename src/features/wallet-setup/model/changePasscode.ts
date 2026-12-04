import type { Rekey } from '@/entities/wallet'
import { isMnemonicWallet, planPasscodeChange, useWalletStore, VaultError } from '@/entities/wallet'
import { getHashedPasscode, useAuthStore, writePasscodeHashStrict } from '@/kernel/auth'

/**
 * Changes the app passcode without losing a wallet:
 * 1. every wallet the old passcode opens is decrypted, encrypted with the new
 *    one and checked by a round trip (planPasscodeChange); any failure throws
 *    before anything is written;
 * 2. the wallet list is written (one key, strict), then the new hash (strict);
 * 3. if the hash write fails, the wallets are put back under the old passcode.
 * Replaced blobs are kept (previousEncryptedMnemonics), so even a failed
 * rollback leaves every wallet recoverable with "Unlock with old passcode".
 */
export async function changePasscode(oldPasscode: string, newPasscode: string): Promise<void> {
  const hash = useAuthStore.getState().hashedPasscode
  if (!hash)
    throw new VaultError('NO_HASH')
  if (getHashedPasscode(oldPasscode) !== hash)
    throw new VaultError('WRONG_PASSCODE')
  if (oldPasscode === newPasscode)
    return

  const store = useWalletStore.getState()
  const plan = planPasscodeChange(store.addresses, oldPasscode, newPasscode)
  const before = new Map(store.addresses.filter(isMnemonicWallet).map(w => [w.address, w]))

  await store.rekeyWallets(plan)
  try {
    await writePasscodeHashStrict(newPasscode)
  }
  catch (error) {
    const rollback: Rekey[] = plan.map((p) => {
      const original = before.get(p.address)!
      return {
        address: p.address,
        encryptedMnemonic: original.encryptedMnemonic,
        previousEncryptedMnemonics: [...(original.previousEncryptedMnemonics ?? []), p.encryptedMnemonic],
      }
    })
    await useWalletStore.getState().rekeyWallets(rollback).catch(() => {
      console.error('Passcode change: rollback failed; wallets stay recoverable with the new passcode')
    })
    throw error
  }
}
