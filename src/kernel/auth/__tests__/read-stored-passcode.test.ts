import { describe, expect, it, vi } from 'vitest'

vi.mock('@/kernel/cloud-storage', () => ({ cloudStorageService: {} }))
const { readStoredPasscode } = await import('../utils/readStoredPasscode')
async function noWait() {}

describe('readStoredPasscode', () => {
  it('found and none', async () => {
    await expect(readStoredPasscode(async () => 'abc', noWait)).resolves.toEqual({ state: 'found', hash: 'abc' })
    await expect(readStoredPasscode(async () => null, noWait)).resolves.toEqual({ state: 'none' })
  })
  it('a read error is retried, and never reported as "none"', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let calls = 0
    const flaky = async () => {
      calls++
      if (calls < 3)
        throw new Error('CloudStorage unavailable')
      return 'abc'
    }
    await expect(readStoredPasscode(flaky, noWait)).resolves.toEqual({ state: 'found', hash: 'abc' })
    await expect(readStoredPasscode(async () => {
      throw new Error('down')
    }, noWait)).resolves.toEqual({ state: 'unreadable' })
  })
})
