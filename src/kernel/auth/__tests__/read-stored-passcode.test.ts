import { describe, expect, it, vi } from 'vitest'

vi.mock('@/kernel/cloud-storage', () => ({ cloudStorageService: {} }))
const { readPasscodeHashStrict, readStoredPasscode } = await import('../utils/readStoredPasscode')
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

describe('readPasscodeHashStrict (a damaged value is never "no passcode")', () => {
  const at = (raw: string | null) => async () => raw
  it('reads the JSON string the app writes', async () => {
    expect(await readPasscodeHashStrict(at(JSON.stringify('0cc175b9c0f1b6a831c399e269772661')))).toBe('0cc175b9c0f1b6a831c399e269772661')
  })
  it('accepts a bare md5 hex (older writes)', async () => {
    expect(await readPasscodeHashStrict(at('0CC175B9C0F1B6A831C399E269772661'))).toBe('0CC175B9C0F1B6A831C399E269772661')
  })
  it('nothing stored is null', async () => {
    for (const raw of [null, '', 'undefined', 'null'])
      expect(await readPasscodeHashStrict(at(raw))).toBeNull()
  })
  it('damaged data throws, so startup says "unreadable", not "set a passcode"', async () => {
    await expect(readPasscodeHashStrict(at('{oops'))).rejects.toThrow()
    await expect(readPasscodeHashStrict(at('42'))).rejects.toThrow()
    expect(await readStoredPasscode(() => readPasscodeHashStrict(at('{oops')), async () => {})).toEqual({ state: 'unreadable' })
  })
})
