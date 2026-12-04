import { SPRING } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { m, useReducedMotion } from 'motion/react'
import checkMark from './stickers/check-mark.webp'
import key from './stickers/key.webp'
import locked from './stickers/locked.webp'
import magnifyingGlass from './stickers/magnifying-glass.webp'
import memo from './stickers/memo.webp'
import mobilePhoneWithArrow from './stickers/mobile-phone-with-arrow.webp'
import moneyBag from './stickers/money-bag.webp'
import moneyWithWings from './stickers/money-with-wings.webp'
import seeNoEvil from './stickers/see-no-evil.webp'
import shield from './stickers/shield.webp'

/**
 * Illustration slots of the app. Owner decision 2026-12-04: illustrations are
 * Fluent animated emoji stickers only, no cards or backdrops behind them.
 *
 * Until the `Sticker` component and its animated assets land from
 * proto/visual, each slot shows the static Fluent 3D PNG of the same emoji
 * (Microsoft Fluent Emoji, MIT, `stickers/LICENSE`). Swap the body for
 * `<Sticker name=… size=… playKey=… />` then; the slot names, sizes and
 * positions stay. Illustrations are decorative (`aria-hidden`): the screen's
 * title carries the meaning.
 */
const STICKERS = {
  'welcome-coins': moneyWithWings, // 💸
  'wallet': moneyBag, // 💰
  'passcode': locked, // 🔒
  'covers-eyes': seeNoEvil, // 🙈
  'biometry-face': shield, // 🛡️
  'biometry-finger': shield,
  'seed-backup': memo, // 📝
  'seed-check': magnifyingGlass, // 🔍
  'seed-done': checkMark, // ✅
  'import': key, // 🔑
  'add-to-home': mobilePhoneWithArrow, // 📲
} as const

export type IllustrationName = keyof typeof STICKERS

export function Illustration({ name, size = 120, playKey = 0, className }: {
  name: IllustrationName
  /** Square size in px: 120 on steps, 160 for the welcome hero. */
  size?: number
  /** Change it to play the sticker again (e.g. the monkey after a wrong passcode). */
  playKey?: number
  className?: string
}) {
  const reduced = useReducedMotion()
  return (
    <m.img
      key={playKey}
      src={STICKERS[name]}
      alt=""
      aria-hidden
      draggable={false}
      width={size}
      height={size}
      data-illustration={name}
      className={cn('shrink-0 select-none', className)}
      style={{ width: size, height: size }}
      initial={reduced ? false : { opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0 } : SPRING.pop}
    />
  )
}
