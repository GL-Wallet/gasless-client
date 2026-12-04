import { describe, expect, it } from 'vitest'
import { isAppearance, overridePalette, resolveColorScheme, TELEGRAM_IOS_PALETTE } from '../appearance'

describe('resolveColorScheme', () => {
  it('system follows Telegram, then the OS outside Telegram', () => {
    expect(resolveColorScheme('system', 'dark', 'light')).toBe('dark')
    expect(resolveColorScheme('system', 'light', 'dark')).toBe('light')
    expect(resolveColorScheme('system', undefined, 'dark')).toBe('dark')
  })
  it('light and dark override Telegram and the OS', () => {
    expect(resolveColorScheme('light', 'dark', 'dark')).toBe('light')
    expect(resolveColorScheme('dark', 'light', 'light')).toBe('dark')
    expect(resolveColorScheme('dark', undefined, 'light')).toBe('dark')
  })
})

describe('overridePalette', () => {
  it('none for system, the Telegram iOS palette otherwise', () => {
    expect(overridePalette('system')).toBeNull()
    expect(overridePalette('light')?.secondary_bg_color).toBe('#efeff4')
    expect(overridePalette('dark')).toBe(TELEGRAM_IOS_PALETTE.dark)
  })
})

describe('isAppearance', () => {
  it('accepts only the three choices', () => {
    expect(['system', 'light', 'dark'].every(isAppearance)).toBe(true)
    expect(isAppearance('auto')).toBe(false)
    expect(isAppearance(null)).toBe(false)
  })
})
