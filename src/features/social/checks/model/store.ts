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
  /**
   * The check key as it was encrypted before a passcode change (newest last).
   * Kept so the key still opens with either passcode; never dropped.
   */
  prevEncKeys?: string[]
}

/**
 * Throws unless the value is stored and reads back identical. Money must not
 * move before the key is safely saved (cloudStorageService.set swallows errors).
 */
export async function saveCheck(check: StoredCheck) {
  const key = `${PREFIX}${check.address}`
  const value = JSON.stringify(check)
  await cloudStorageService.backend.setItem(key, value)
  const readBack = await cloudStorageService.backend.getItem(key)
  if (readBack !== value)
    throw new Error('Could not save the check key to Telegram CloudStorage')
}

// While a passcode change re-encrypts check keys, status updates wait (a
// read-modify-write meanwhile could put back a key without its kept copy).
let rekeying: Promise<unknown> = Promise.resolve()
export function whileRekeyingChecks<T>(fn: () => Promise<T>): Promise<T> {
  const run = rekeying.then(fn, fn)
  rekeying = run.catch(() => {})
  return run
}

export async function updateCheck(address: string, patch: Partial<StoredCheck>) {
  await rekeying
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

const CHECK_KEY = /^[0-9a-f]{64}$/i

function tryDecryptCheckKey(blob: string, passcode: string): string | null {
  try {
    const key = decrypt(blob, passcode)
    return CHECK_KEY.test(key) ? key : null
  }
  catch {
    return null
  }
}

/** The check key, from its current blob or one kept from before a passcode change. */
export function decryptCheckKey(check: StoredCheck, passcode: string): string {
  for (const blob of [check.encKey, ...[...(check.prevEncKeys ?? [])].reverse()]) {
    const key = tryDecryptCheckKey(blob, passcode)
    if (key)
      return key
  }
  throw new Error('Wrong passcode')
}

/** Every stored check, strictly: a storage error throws (a passcode change must see them all). */
export async function listChecksStrict(): Promise<StoredCheck[]> {
  const keys = (await cloudStorageService.backend.getKeys()).filter(k => k.startsWith(PREFIX))
  const checks: StoredCheck[] = []
  for (const key of keys) {
    const raw = await cloudStorageService.backend.getItem(key)
    try {
      const check = JSON.parse(raw) as StoredCheck
      if (check?.address && check.encKey)
        checks.push(check)
    }
    catch {}
  }
  return checks
}

/**
 * Passcode change: each check key the old passcode opens, encrypted with the
 * new one (round trip verified); the old blob is kept in prevEncKeys, so the
 * check opens with either passcode whatever happens next. Throws on any failure.
 */
export function planCheckRekeys(checks: StoredCheck[], oldPasscode: string, newPasscode: string): StoredCheck[] {
  const out: StoredCheck[] = []
  for (const check of checks) {
    const key = tryDecryptCheckKey(check.encKey, oldPasscode)
    if (!key)
      continue
    const encKey = encrypt(key, newPasscode)
    if (tryDecryptCheckKey(encKey, newPasscode) !== key)
      throw new Error('Check key round trip failed')
    out.push({ ...check, encKey, prevEncKeys: [...(check.prevEncKeys ?? []), check.encKey] })
  }
  return out
}
