import { isTelegramRuntime } from '@/shared/lib/runtime'
import { cloudStorage } from '@/shared/lib/telegram'

// 1.x -> 3.x: get -> getItem, set -> setItem, delete -> deleteItem. getItem
// still resolves '' for a missing key. The SDK must be initialized
// (initTelegram in main.tsx) before the first call.

interface KeyValueBackend {
  getItem: (key: string) => Promise<string>
  setItem: (key: string, value: string) => Promise<void>
  deleteItem: (key: string) => Promise<void>
  getKeys: () => Promise<string[]>
}

const WEB_PREFIX = 'gasless-web:'

/**
 * Values older builds could write for "nothing": JSON.stringify(undefined)
 * reached setItem as undefined and was stored as the text "undefined".
 */
function isEmptyRaw(raw: string | null | undefined): boolean {
  return !raw || raw === 'undefined' || raw === 'null'
}

/**
 * Outside Telegram (plain web, wallet DApp browsers) there is no CloudStorage.
 * This localStorage stand-in only ever holds connected (external) wallets,
 * settings and the web session: the wallet store refuses to persist a
 * mnemonic wallet outside Telegram (spec 007).
 */
const webBackend: KeyValueBackend = {
  // Reads throw when storage is blocked (callers tell that from "empty");
  // writes throw on quota errors and set() catches them.
  async getItem(key) {
    return localStorage.getItem(WEB_PREFIX + key) ?? ''
  },
  async setItem(key, value) {
    localStorage.setItem(WEB_PREFIX + key, value)
  },
  async deleteItem(key) {
    localStorage.removeItem(WEB_PREFIX + key)
  },
  async getKeys() {
    return Object.keys(localStorage)
      .filter(k => k.startsWith(WEB_PREFIX))
      .map(k => k.slice(WEB_PREFIX.length))
  },
}

const telegramBackend: KeyValueBackend = {
  getItem: key => cloudStorage.getItem(key),
  setItem: (key, value) => cloudStorage.setItem(key, value),
  deleteItem: key => cloudStorage.deleteItem(key),
  getKeys: () => cloudStorage.getKeys(),
}

class CloudStorageService {
  get backend(): KeyValueBackend {
    return isTelegramRuntime() ? telegramBackend : webBackend
  }

  /** True when data lives in Telegram CloudStorage (may hold an encrypted mnemonic). */
  get isTelegram(): boolean {
    return isTelegramRuntime()
  }

  /**
   * Like get(), but a read or parse error is thrown instead of being reported as
   * null, so callers can tell "nothing stored" (null) apart from "couldn't read".
   */
  async getStrict<P>(key: string): Promise<P | null> {
    const rawData = await this.backend.getItem(key)
    if (isEmptyRaw(rawData))
      return null
    try {
      return JSON.parse(rawData) as P
    }
    catch {
      // Corrupt value: treat as nothing stored, so callers can save a fresh one.
      // Only a real storage read error is thrown.
      console.error(`CloudStorage value for "${key}" is not valid JSON; treating it as empty.`)
      return null
    }
  }

  async get<P>(key: string): Promise<P | null> {
    try {
      return await this.getStrict<P>(key)
    }
    catch (error) {
      console.error('Failed to retrieve from CloudStorage:', error)
      return null
    }
  }

  /**
   * Like get(), but tells "nothing stored" (`value: null`) apart from "could
   * not read" (throws). Callers that write back what they read must not treat
   * a read error as an empty value.
   */
  async read<P>(key: string): Promise<{ value: P | null }> {
    const rawData = await this.backend.getItem(key)
    if (isEmptyRaw(rawData))
      return { value: null }
    // Any other unparsable value throws on purpose: the wallet store then never
    // writes over it (it may be the only copy of an encrypted phrase).
    return { value: JSON.parse(rawData) as P }
  }

  /**
   * Stores `value` as JSON. Never writes undefined (nor the text "undefined"):
   * such a call is skipped and the stored value stays. Errors (quota, size
   * limit, storage blocked) are logged, never thrown.
   */
  async set<V>(key: string, value: V) {
    if (value === undefined) {
      console.warn(`CloudStorage: refusing to store undefined for "${key}"; the stored value is kept.`)
      return
    }
    try {
      const json = JSON.stringify(value)
      if (json === undefined)
        return
      await this.backend.setItem(key, json)
    }
    catch (error) {
      console.error('Failed to save to CloudStorage:', error)
    }
  }

  async delete(key: string) {
    try {
      await this.backend.deleteItem(key)
    }
    catch (error) {
      console.error('Failed to delete from CloudStorage:', error)
    }
  }

  async getAll(): Promise<Record<string, string>> {
    try {
      const keys = await this.backend.getKeys()
      if (!keys.length)
        return {}

      const entries: Record<string, string> = {}
      for (const key of keys) {
        const raw = await this.backend.getItem(key).catch(() => '')
        entries[key] = raw ?? ''
      }
      return entries
    }
    catch (error) {
      console.error('Failed to retrieve all from CloudStorage:', error)
      return {}
    }
  }

  /** Deletes every key, or only those `shouldDelete` accepts. */
  async reset(shouldDelete: (key: string) => boolean = () => true) {
    try {
      const keys = await this.backend.getKeys()
      await Promise.all(keys.filter(shouldDelete).map(k => this.backend.deleteItem(k)))
    }
    catch (error) {
      console.error('Failed to reset CloudStorage:', error)
    }
  }
}

export const cloudStorageService = new CloudStorageService()
