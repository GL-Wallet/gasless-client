import { describe, expect, it } from 'vitest'
import { telegramStartLink } from '../ui/RewardsHero'

describe('telegramStartLink', () => {
  it('named Mini App link: startapp', () => {
    expect(telegramStartLink('https://t.me/GaslessWalletBot/wallet', 'abc')).toBe('https://t.me/GaslessWalletBot/wallet?startapp=abc')
  })
  it('bare bot link (no Main Mini App): start, so the bot records the referral', () => {
    expect(telegramStartLink('https://t.me/gasless_dev_bot', 'abc')).toBe('https://t.me/gasless_dev_bot?start=abc')
  })
})
