import type { AnimationItem } from 'lottie-web'
import { cn } from '@/shared/lib/utils'
import { useEffect, useRef, useState } from 'react'
import electricPlugUrl from './stickers/electric-plug.json?url'
import grimacingUrl from './stickers/grimacing.json?url'
import partyPopperUrl from './stickers/party-popper.json?url'
import seedlingUrl from './stickers/seedling.json?url'

/**
 * Stable sticker names. Files are Noto Animated Emoji (Google, CC BY 4.0, see
 * docs/design/ASSETS.md: a non-dev screen that shows one needs the in-app credit
 * in the same PR). Our own Zip sticker set (.tgs/Lottie) replaces entries later
 * without touching screens.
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
  /** Change it to play again (a Replay button, a new success). Reuses the loaded player. */
  playKey?: number
  className?: string
}

const REDUCED = '(prefers-reduced-motion: reduce)'

/**
 * Telegram-sticker-style animation (Lottie, the format inside .tgs files).
 *
 * - Lazy: lottie-web's light SVG player (46.5 KB gz, its own `lottie` chunk, see
 *   vite.config.ts) and the JSON (2-12 KB gz each) load on first render.
 *   The import() must stay in a .tsx file: rollup-obfuscator only transforms
 *   .js/.ts (vite.config.ts, spec 005 gotcha 13), so this import is not mangled.
 * - prefers-reduced-motion (live): shows the file's `rest` marker frame, never plays.
 * - Plays only while on screen and while the Mini App is visible.
 * - Decorative (aria-hidden): the screen's text carries the meaning.
 */
export function Sticker({ name, size = 112, plays = 1, playKey = 0, className }: StickerProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const animRef = useRef<AnimationItem | null>(null)
  const leftRef = useRef(0)
  const syncRef = useRef<() => void>(() => {})
  const [ready, setReady] = useState(false)
  const src = STICKERS[name]

  useEffect(() => {
    const box = boxRef.current
    if (!box)
      return
    let cancelled = false
    let inView = true
    let rest = 0
    const reducedQuery = window.matchMedia(REDUCED)
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      sync()
    })

    function sync() {
      const anim = animRef.current
      if (!anim)
        return
      if (reducedQuery.matches) {
        anim.goToAndStop(rest, true)
        return
      }
      if (inView && document.visibilityState === 'visible' && leftRef.current > 0)
        anim.play()
      else
        anim.pause()
    }
    syncRef.current = sync

    function onComplete() {
      const anim = animRef.current
      if (!anim)
        return
      leftRef.current -= 1
      if (leftRef.current > 0) {
        anim.goToAndStop(0, true)
        sync()
      }
      else {
        anim.goToAndStop(rest, true)
      }
    }

    Promise.all([
      import('lottie-web/build/player/lottie_light').then(m => m.default),
      fetch(src).then(r => r.json() as Promise<{ markers?: { cm: string, tm: number }[] }>),
    ]).then(([lottie, data]) => {
      if (cancelled)
        return
      rest = data.markers?.find(m => m.cm === 'rest')?.tm ?? 0
      const anim = lottie.loadAnimation({
        container: box,
        renderer: 'svg',
        loop: plays === true,
        autoplay: false,
        animationData: data,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: true },
      })
      animRef.current = anim
      leftRef.current = plays === true ? Infinity : plays
      anim.addEventListener('DOMLoaded', () => setReady(true))
      anim.addEventListener('complete', onComplete)
      observer.observe(box)
      sync()
    }).catch((error) => {
      // A missing sticker must never break the screen: the reserved box stays.
      console.warn('[sticker] could not load', name, error)
    })

    document.addEventListener('visibilitychange', sync)
    reducedQuery.addEventListener('change', sync)
    return () => {
      cancelled = true
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reducedQuery.removeEventListener('change', sync)
      animRef.current?.destroy() // also drops the DOMLoaded/complete listeners
      animRef.current = null
      setReady(false)
    }
  }, [src, name, plays])

  // Replay on the loaded player: no refetch, no placeholder flash.
  useEffect(() => {
    if (playKey === 0 || !animRef.current)
      return
    leftRef.current = plays === true ? Infinity : plays
    animRef.current.goToAndStop(0, true)
    syncRef.current()
  }, [playKey, plays])

  return (
    <div aria-hidden className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <div className={cn('absolute inset-[18%] rounded-full bg-ds-fill transition-opacity duration-200', ready && 'opacity-0')} />
      <div ref={boxRef} className={cn('absolute inset-0 transition-opacity duration-200', ready ? 'opacity-100' : 'opacity-0')} />
    </div>
  )
}
