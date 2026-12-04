// Sender-side record of created checks, so the sender can re-share or reclaim.
// One CloudStorage key per check ("chk_<address>"); the check key is AES-encrypted
// with the wallet passcode, like the wallet mnemonic.
import { cloudStorageService } from '@/kernel/cloud-storage'
import { decrypt, encrypt } from '@/shared/lib/crypto-js'

const PREFIX = 'chk_'

export interface StoredCheck {
  address: string
  encKey: string
  amount: number
  createdAt: number
  status: 'creating' | 'funded' | 'fund_failed' | 'reclaimed'
  fundTxid?: string
  /**
   * The USDT funding outcome was unknown ("may already be sent"). Until this time
   * a check with no USDT shows "Funding", not "Claimed", and the TRX-only reclaim
   * is blocked: sweeping the fee reserve early would strand USDT that lands later.
   */
  fundPendingUntil?: number
}

/**
 * Throws unless the value is stored and reads back identical. Money must not
 * move before the key is safely saved (cloudStorageService.set swallows errors).
 */
export async function saveCheck(check: StoredCheck) {
  const key = `${PREFIX}${check.address}`
  const value = JSON.stringify(check)
  await cloudStorageService.cloudStorage.setItem(key, value)
  const readBack = await cloudStorageService.cloudStorage.getItem(key)
  if (readBack !== value)
    throw new Error('Could not save the check key to Telegram CloudStorage')
}

export async function updateCheck(address: string, patch: Partial<StoredCheck>) {
  const current = await cloudStorageService.get<StoredCheck>(`${PREFIX}${address}`)
  if (current)
    await saveCheck({ ...current, ...patch }).catch(() => {})
}

export async function listChecks(): Promise<StoredCheck[]> {
  const all = await cloudStorageService.getAll()
  return Object.entries(all)
    .filter(([key]) => key.startsWith(PREFIX))
    .map(([, raw]) => {
      try {
        return JSON.parse(raw) as StoredCheck
      }
      catch {
        return null
      }
    })
    .filter((c): c is StoredCheck => !!c?.address)
    .sort((a, b) => b.createdAt - a.createdAt)
}

export function encryptCheckKey(privateKey: string, passcode: string) {
  return encrypt(privateKey, passcode)
}

export function decryptCheckKey(check: StoredCheck, passcode: string): string {
  const key = decrypt(check.encKey, passcode)
  if (!/^[0-9a-f]{64}$/i.test(key))
    throw new Error('Wrong passcode')
  return key
}
