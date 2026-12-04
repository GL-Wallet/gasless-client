import { describe, expect, it } from 'vitest'
import { tabForPath } from '../TabBar'

describe('tabForPath', () => {
  it.each([
    ['/', '/'],
    ['', '/'],
    ['/?sheet=send', '/'],
    ['/#tgWebAppData=x', '/'],
    ['/index.html', '/'],
    ['//', '/'],
    ['/transactions/USDT', '/'],
    ['/activity', '/activity'],
    ['/activity/', '/activity'],
    ['/Activity', '/activity'],
    ['/transaction/abc', '/activity'],
    ['/referral/', '/referral'],
    ['/app-settings', '/app-settings'],
    ['/settings/language', '/app-settings'],
  ])('%s -> %s', (path, tab) => {
    expect(tabForPath(path)).toBe(tab)
  })

  it.each(['/wallet-transfer', '/wallet-exchange', '/transaction-result/x', '/activityx', '/settingsx'])('%s has no tab', (path) => {
    expect(tabForPath(path)).toBeNull()
  })
})
