import { EASE_IOS } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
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

let preloaded = false
/**
 * Fetch and decode every sticker once (called on the welcome screen), so the
 * next steps paint their art in the first frame instead of popping in late.
 */
export function preloadIllustrations() {
  if (preloaded || typeof Image === 'undefined')
    return
  preloaded = true
  for (const src of new Set(Object.values(STICKERS))) {
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    void img.decode?.().catch(() => {})
  }
}

/**
 * A sticker, painted at once (no entrance animation: the page crossfade is the
 * entrance, and a pop-in after it reads as a late load). Change `playKey` to
 * replay it (a small squash, e.g. the monkey after a wrong passcode); the
 * image itself is never remounted, so it never flashes.
 */
export function Illustration({ name, size = 96, playKey = 0, className }: {
  name: IllustrationName
  /** Square size in px: 96 on centred steps, 80 on form-like steps. */
  size?: number
  playKey?: number
  className?: string
}) {
  const reduced = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLImageElement>()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduced || !scope.current)
      return
    void animate(scope.current, { scale: [1, 0.86, 1.06, 1] }, { duration: 0.42, ease: EASE_IOS })
  }, [playKey, reduced, animate, scope])

  return (
    <img
      ref={scope}
      src={STICKERS[name]}
      alt=""
      aria-hidden
      draggable={false}
      decoding="sync"
      width={size}
      height={size}
      data-illustration={name}
      className={cn('shrink-0 select-none', className)}
      style={{ width: size, height: size }}
    />
  )
}
