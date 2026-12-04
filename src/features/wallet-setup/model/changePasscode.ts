import { planPasscodeChange, useWalletStore, VaultError } from '@/entities/wallet'
import { listChecksStrict, planCheckRekeys, saveCheck, whileRekeyingChecks } from '@/features/social/checks/model/store'
import { getHashedPasscode, useAuthStore, writePasscodeHashStrict } from '@/kernel/auth'
import { readPasscodeHashStrict } from '@/kernel/auth/utils/readStoredPasscode'

/**
 * Changes the app passcode without losing a key:
 * 1. every wallet and check key the old passcode opens is decrypted, encrypted
 *    with the new one and checked by a round trip; any failure throws before
 *    anything is written;
 * 2. check keys are saved (each keeps its old blob, so it opens with either
 *    passcode), then the wallet list (one key; every replaced blob archived
 *    first), then the new hash; every write is strict;
 * 3. if the hash write reports an error, the stored hash is read back: written
 *    after all → done; still the old one → the wallets go back under the old
 *    passcode. Replaced blobs stay archived, so every wallet stays recoverable
 *    ("Unlock with old passcode") whatever fails.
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
  await whileRekeyingChecks(async () => {
    const checks = planCheckRekeys(await listChecksStrict(), oldPasscode, newPasscode)
    for (const check of checks)
      await saveCheck(check)
  })
  await store.rekeyWallets(plan)
  try {
    await writePasscodeHashStrict(newPasscode)
  }
  catch (error) {
    const stored = await readPasscodeHashStrict().catch(() => undefined)
    if (stored === getHashedPasscode(newPasscode))
      return
    if (stored === hash) {
      const back = planPasscodeChange(useWalletStore.getState().addresses, newPasscode, oldPasscode)
      await useWalletStore.getState().rekeyWallets(back).catch(() => {
        console.error('Passcode change: rollback failed; wallets stay recoverable with the new passcode')
      })
    }
    throw error
  }
}
