import { cloudStorage } from '@/shared/lib/telegram'

// 1.x -> 3.x: get -> getItem, set -> setItem, delete -> deleteItem. getItem
// still resolves '' for a missing key. The SDK must be initialized
// (initTelegram in main.tsx) before the first call.
class CloudStorageService {
  cloudStorage = cloudStorage

  async get<P>(key: string): Promise<P | null> {
    try {
      const rawData = await this.cloudStorage.getItem(key)
      if (!rawData)
        return null

      const data = JSON.parse(rawData)
      return data as P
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
