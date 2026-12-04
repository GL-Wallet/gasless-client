import { cloudStorage } from '@/shared/lib/telegram'

// 1.x -> 3.x: get -> getItem, set -> setItem, delete -> deleteItem. getItem
// still resolves '' for a missing key. The SDK must be initialized
// (initTelegram in main.tsx) before the first call.
class CloudStorageService {
  cloudStorage = cloudStorage

  /**
   * Like get(), but a read or parse error is thrown instead of being reported as
   * null, so callers can tell "nothing stored" (null) apart from "couldn't read".
   */
  async getStrict<P>(key: string): Promise<P | null> {
    const rawData = await this.cloudStorage.getItem(key)
    if (!rawData)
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

  async set<V>(key: string, value: V) {
    try {
      await this.cloudStorage.setItem(key, JSON.stringify(value))
    }
    catch (error) {
      console.error('Failed to save to CloudStorage:', error)
    }
  }

  async getAll(): Promise<Record<string, string>> {
    try {
      const keys = await this.cloudStorage.getKeys()
      if (!keys.length)
        return {}

      const entries: Record<string, string> = {}
      for (const key of keys) {
        const raw = await this.cloudStorage.getItem(key)
        entries[key] = raw ?? ''
      }
      return entries
    }
    catch (error) {
      console.error('Failed to retrieve all from CloudStorage:', error)
      return {}
    }
  }

  async reset() {
    try {
      const keys = await this.cloudStorage.getKeys()
      keys.forEach(k => this.cloudStorage.deleteItem(k))
    }
    catch (error) {
      console.error('Failed to save to CloudStorage:', error)
    }
  }
}

export const cloudStorageService = new CloudStorageService()
