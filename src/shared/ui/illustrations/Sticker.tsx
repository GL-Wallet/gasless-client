import type { AnimationItem } from 'lottie-web'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { useEffect, useRef, useState } from 'react'
import electricPlugUrl from './stickers/electric-plug.json?url'
import grimacingUrl from './stickers/grimacing.json?url'
import partyPopperUrl from './stickers/party-popper.json?url'
import seedlingUrl from './stickers/seedling.json?url'

/**
 * Stable sticker names. Files are Noto Animated Emoji (Google, CC BY 4.0, see
 * docs/design/ASSETS.md); a custom Gasless sticker set (our own .tgs/Lottie) can
 * replace any entry without touching the screens.
 */
const STICKERS = {
  'party-popper': partyPopperUrl,
  'seedling': seedlingUrl,
  'electric-plug': electricPlugUrl,
  'grimacing': grimacingUrl,
} as const

export type StickerName = keyof typeof STICKERS

interface StickerProps {
  name: StickerName
  /** Square size in CSS px. The box is reserved before anything loads (no layout shift). */
  size?: number
  /** true: loop. A number: play that many times, then rest. Default 1. */
  plays?: true | number
  /** Change it to play again (a Replay button, a new success). */
  playKey?: number
  className?: string
}

/**
 * Telegram-sticker-style animation (Lottie, the format inside .tgs files).
 *
 * - Lazy: lottie-web's light SVG player (46 KB gz, its own `lottie` chunk, see
 *   vite.config.ts) and the JSON (2-12 KB gz each) load on first render.
 *   The import() lives in a .tsx file on purpose: rollup-obfuscator only
 *   transforms .js/.ts (spec 005, gotcha 13), so this import is not mangled.
 * - prefers-reduced-motion: shows the file's `rest` marker frame, never plays.
 * - Paused off screen and while the Mini App is hidden.
 * - Decorative (aria-hidden): the screen's text carries the meaning.
 */
export function Sticker({ name, size = 112, plays = 1, playKey = 0, className }: StickerProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const src = STICKERS[name]

  useEffect(() => {
    const box = boxRef.current
    if (!box)
      return
    let cancelled = false
    let anim: AnimationItem | undefined
    let observer: IntersectionObserver | undefined
    let onVisibility: (() => void) | undefined
    const still = prefersReducedMotion()

    Promise.all([
      import('lottie-web/build/player/lottie_light').then(m => m.default),
      fetch(src).then(r => r.json() as Promise<{ markers?: { cm: string, tm: number }[] }>),
    ]).then(([lottie, data]) => {
      if (cancelled)
        return
      const rest = data.markers?.find(m => m.cm === 'rest')?.tm ?? 0
      const item = lottie.loadAnimation({
        container: box,
        renderer: 'svg',
        loop: plays === true,
        autoplay: false,
        animationData: data,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: true },
      })
      anim = item
      item.addEventListener('DOMLoaded', () => setReady(true))

      if (still) {
        item.goToAndStop(rest, true)
        return
      }

      let left = plays === true ? Infinity : plays
      item.addEventListener('complete', () => {
        left -= 1
        if (left > 0)
          item.goToAndPlay(0, true)
        else
          item.goToAndStop(rest, true)
      })

      let inView = true
      const sync = () => {
        if (inView && document.visibilityState === 'visible' && left > 0)
          item.play()
        else
          item.pause()
      }
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        sync()
      })
      observer.observe(box)
      onVisibility = sync
      document.addEventListener('visibilitychange', onVisibility)
      sync()
    }).catch((error) => {
      // A missing sticker must never break the screen: the reserved box stays.
      console.warn('[sticker] could not load', name, error)
    })

    return () => {
      cancelled = true
      observer?.disconnect()
      if (onVisibility)
        document.removeEventListener('visibilitychange', onVisibility)
      anim?.destroy() // also drops the DOMLoaded/complete listeners
      setReady(false)
    }
  }, [src, name, plays, playKey])

  return (
    <div aria-hidden className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <div className={cn('absolute inset-[18%] rounded-full bg-ds-fill transition-opacity duration-200', ready && 'opacity-0')} />
      <div ref={boxRef} className={cn('absolute inset-0 transition-opacity duration-200', ready ? 'opacity-100' : 'opacity-0')} />
    </div>
  )
}
