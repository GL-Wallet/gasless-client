import { beforeEach, describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => ({
  addSupported: vi.fn(() => true),
  checkSupported: vi.fn(() => true),
  check: vi.fn(async () => 'missed'),
  add: vi.fn(),
}))
vi.mock('@tma.js/sdk-react', () => ({
  addToHomeScreen: Object.assign(sdk.add, { isSupported: sdk.addSupported }),
  checkHomeScreenStatus: Object.assign(sdk.check, { isSupported: sdk.checkSupported }),
  on: vi.fn(() => () => {}),
}))

const { getHomeScreenStatus, maybePromptAddToHomeScreen, requestAddToHomeScreen } = await import('../home-screen')

function notInitialised(): boolean {
  throw new Error('SDK is not initialised')
}

describe('home screen helpers never throw (plain web, old clients)', () => {
  beforeEach(() => {
    sdk.addSupported.mockImplementation(() => true)
    sdk.checkSupported.mockImplementation(() => true)
    sdk.add.mockReset()
  })

  it('reports the status when supported', async () => {
    await expect(getHomeScreenStatus()).resolves.toBe('missed')
  })
  it('isSupported() throwing means unsupported, not a crash', async () => {
    sdk.addSupported.mockImplementation(notInitialised)
    await expect(getHomeScreenStatus()).resolves.toBe('unsupported')
    expect(requestAddToHomeScreen()).toBe(false)
    await expect(maybePromptAddToHomeScreen()).resolves.toBeUndefined()
    expect(sdk.add).not.toHaveBeenCalled()
  })
  it('a failing status check is unknown', async () => {
    sdk.check.mockRejectedValueOnce(new Error('timeout'))
    await expect(getHomeScreenStatus()).resolves.toBe('unknown')
  })
})
