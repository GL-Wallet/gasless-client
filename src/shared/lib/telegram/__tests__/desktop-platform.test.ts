import { describe, expect, it } from 'vitest'
import { isDesktopPlatform } from '../launch'

describe('isDesktopPlatform', () => {
  it.each(['tdesktop', 'macos', 'weba', 'webk', 'web'])('%s is desktop', p => expect(isDesktopPlatform(p)).toBe(true))
  it.each(['ios', 'android', 'android_x', 'unknown'])('%s is not', p => expect(isDesktopPlatform(p)).toBe(false))
})
