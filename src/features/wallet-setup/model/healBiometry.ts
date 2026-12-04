import type { Rekey, Wallet } from '@/entities/wallet'
import { isMnemonicWallet, lockedWalletAddresses, planUnlockWithOldPasscode, readWalletArchive, useWalletStore } from '@/entities/wallet'
import { updateBiometryToken } from '@/shared/hooks/useBiometry'

interface Deps {
  wallets: () => Wallet[]
  readArchive: (address: string) => Promise<string[]>
  rekey: (updates: Rekey[]) => Promise<void>
  saveToken: (token: string) => Promise<boolean | null>
}

const defaults: Deps = {
  wallets: () => useWalletStore.getState().addresses,
  readArchive: address => readWalletArchive(address),
  rekey: updates => useWalletStore.getState().rekeyWallets(updates),
  saveToken: token => updateBiometryToken(token),
}

/**
 * Face ID self-heal, after the person typed the right passcode following a
 * stale or missing biometric token. The stale token may be an OLDER passcode
 * that still opens wallets left locked under it: those are re-encrypted with
 * the current passcode first (the old blob is archived, never dropped). Only
 * then is the token overwritten with the current passcode; if the rescue
 * cannot be written, the stale token is kept (it may be the only copy of that
 * old passcode) and the next unlock tries again. Never logs either value.
 * Returns whether the token now holds the current passcode.
 */
export async function healBiometryToken(stale: string | null, passcode: string, deps: Deps = defaults): Promise<boolean> {
  if (stale && stale !== passcode) {
    try {
      const wallets = deps.wallets()
      const locked = new Set(lockedWalletAddresses(wallets, passcode))
      const plans: Rekey[] = []
      for (const wallet of wallets) {
        if (!isMnemonicWallet(wallet) || !locked.has(wallet.address))
          continue
        const archive = await deps.readArchive(wallet.address).catch(() => [])
        try {
          const plan = planUnlockWithOldPasscode(wallet, stale, passcode, archive)
          if (plan)
            plans.push(plan)
        }
        catch {
          // A phrase for another address: leave that wallet as it is.
        }
      }
      if (plans.length)
        await deps.rekey(plans)
    }
    catch {
      return false
    }
  }
  return (await deps.saveToken(passcode)) === true
}
