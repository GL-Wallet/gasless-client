import type { StickerName } from './sticker-registry'
import { EASE_IOS } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Sticker } from './Sticker'
import { STICKERS as ANIMATED } from './sticker-registry'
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
  'warning': seeNoEvil, // 🙈 (static fallback of the animated 🤔)
} as const

/**
 * Slots that play a Telegram animated emoji (Sticker, spec 011; approval
 * pending, see sticker-registry.ts). The static Fluent image stays the
 * fallback for the other slots.
 */
const ANIMATED_FOR: Partial<Record<keyof typeof STICKERS, StickerName>> = {
  'wallet': 'locked-with-key',
  'passcode': 'locked-with-key',
  'covers-eyes': 'see-no-evil',
  'seed-done': 'check-mark',
  'add-to-home': 'mobile-arrow',
  'warning': 'thinking-face',
}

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
  const posters = Object.values(ANIMATED_FOR).map(n => ANIMATED[n].poster)
  for (const src of new Set([...Object.values(STICKERS), ...posters])) {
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
export function Illustration({ name, size = 96, playKey = 0, glow, className }: {
  name: IllustrationName
  /** A soft 200 pt radial glow behind the art (success: 12% green). */
  glow?: 'success'
  /** Square size in px: 96 on centred steps, 80 on form-like steps. */
  size?: number
  playKey?: number
  className?: string
}) {
  const animated = ANIMATED_FOR[name]
  const reduced = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLImageElement>()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (reduced || !scope.current || animated)
      return
    void animate(scope.current, { scale: [1, 0.86, 1.06, 1] }, { duration: 0.42, ease: EASE_IOS })
  }, [playKey, reduced, animate, scope, animated])

  // Animated slots play once on enter (and again on a new playKey), then rest.
  if (animated && glow) {
    return (
      <span className="relative inline-flex">
        <span aria-hidden className="absolute left-1/2 top-1/2 size-[200px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--ds-success-fill)_12%,transparent),transparent)]" />
        <Sticker name={animated} size={size} loop="once" playKey={playKey} className={cn('relative', className)} />
      </span>
    )
  }
  if (animated)
    return <Sticker name={animated} size={size} loop="once" playKey={playKey} className={className} />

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
