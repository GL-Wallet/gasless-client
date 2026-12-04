import { beforeEach, describe, expect, it, vi } from 'vitest'

const data = vi.hoisted(() => new Map<string, string>())
const failures = vi.hoisted(() => ({ write: false }))
vi.mock('@/shared/lib/runtime', () => ({ isTelegramRuntime: () => true }))
vi.mock('@/shared/lib/telegram', () => ({
  cloudStorage: {
    getItem: async (key: string) => data.get(key) ?? '',
    setItem: async (key: string, value: unknown) => {
      if (failures.write)
        throw new Error('QUOTA')
      if (typeof value !== 'string')
        throw new TypeError(`non-string value ${String(value)}`)
      data.set(key, value)
    },
    deleteItem: async (key: string) => void data.delete(key),
    getKeys: async () => [...data.keys()],
  },
}))

const { cloudStorageService } = await import('../service')

describe('cloudStorageService', () => {
  beforeEach(() => {
    data.clear()
    failures.write = false
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('never writes undefined and keeps the stored value', async () => {
    data.set('k', '"kept"')
    await cloudStorageService.set('k', undefined)
    expect(data.get('k')).toBe('"kept"')
    await cloudStorageService.set('fn', () => 1)
    expect(data.has('fn')).toBe(false)
  })

  it('writes JSON for real values', async () => {
    await cloudStorageService.set('k', { a: 1 })
    expect(data.get('k')).toBe('{"a":1}')
  })

  it('a write error (quota) is caught', async () => {
    failures.write = true
    await expect(cloudStorageService.set('k', 'v')).resolves.toBeUndefined()
  })

  it('get tolerates corrupt JSON and legacy "undefined"', async () => {
    data.set('bad', '{not json')
    data.set('legacy', 'undefined')
    await expect(cloudStorageService.get('bad')).resolves.toBeNull()
    await expect(cloudStorageService.get('legacy')).resolves.toBeNull()
    // Nothing was wiped.
    expect(data.get('bad')).toBe('{not json')
  })

  it('read treats "undefined"/"null" as empty but throws on other corrupt data (no overwrite of a wallet)', async () => {
    data.set('legacy', 'undefined')
    data.set('nul', 'null')
    await expect(cloudStorageService.read('legacy')).resolves.toEqual({ value: null })
    await expect(cloudStorageService.read('nul')).resolves.toEqual({ value: null })
    data.set('bad', '{"addresses":[')
    await expect(cloudStorageService.read('bad')).rejects.toThrow()
  })
})
