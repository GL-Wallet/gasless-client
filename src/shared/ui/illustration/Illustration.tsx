import type { StickerName } from '@/shared/ui/illustrations'
import { SPRING } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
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
 * animated emoji stickers only, no cards or backdrops behind them.
 *
 * Each slot is a Telegram animated sticker (`Sticker`, spec 011). The sticker
 * set is not yet approved for production: vite's `drop-unwired-stickers`
 * plugin strips public/stickers/ from builds, so production builds show the
 * static Fluent 3D still of the same emoji (Microsoft Fluent Emoji, MIT,
 * `stickers/LICENSE`) instead. When the set is approved, drop the plugin and
 * the FALLBACK branch. Illustrations are decorative (`aria-hidden`).
 */
const SLOTS = {
  'welcome-coins': { sticker: STICKER_FOR.welcome, still: moneyWithWings },
  'wallet': { sticker: STICKER_FOR.welcome, still: moneyBag },
  'passcode': { sticker: STICKER_FOR.passcodeIntro, still: locked },
  'covers-eyes': { sticker: STICKER_FOR.passcode, still: seeNoEvil },
  'biometry-face': { sticker: STICKER_FOR.faceId, still: shield },
  'biometry-finger': { sticker: STICKER_FOR.faceId, still: shield },
  'seed-backup': { sticker: STICKER_FOR.passcodeIntro, still: memo },
  'seed-check': { sticker: STICKER_FOR.error, still: magnifyingGlass },
  'seed-done': { sticker: STICKER_FOR.sent, still: checkMark },
  'import': { sticker: STICKER_FOR.passcodeIntro, still: key },
  'add-to-home': { sticker: STICKER_FOR.addToHome, still: mobilePhoneWithArrow },
  // ui/rewards-more slots
  'rewards-gift': { sticker: STICKER_FOR.rewards, still: moneyBag },
  'rewards-friends': { sticker: STICKER_FOR.rewards, still: moneyBag },
  'rewards-more': { sticker: STICKER_FOR.rewards, still: moneyBag },
  'activity-empty': { sticker: STICKER_FOR.empty, still: memo },
  'activity-filtered-empty': { sticker: STICKER_FOR.empty, still: magnifyingGlass },
  'payroll-empty': { sticker: STICKER_FOR.payroll, still: memo },
} as const satisfies Record<string, { sticker: StickerName, still: string }>

export type IllustrationName = keyof typeof SLOTS

/** Stickers ship only where public/stickers/ is served: the dev server (incl. mock mode). */
const STICKERS_SERVED = import.meta.env.DEV

export function Illustration({ name, size = 120, playKey = 0, className }: {
  name: IllustrationName
  /** Square size in px: 120 on steps, 160 for the welcome hero. */
  size?: number
  /** Change it to play the sticker again (e.g. the monkey after a wrong passcode). */
  playKey?: number
  className?: string
}) {
  const reduced = useReducedMotion()
  if (STICKERS_SERVED) {
    return (
      <span data-illustration={name} className={cn('block shrink-0', className)}>
        <Sticker name={SLOTS[name].sticker} size={size} playKey={playKey} />
      </span>
    )
  }
  return (
    <m.img
      key={playKey}
      src={SLOTS[name].still}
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
