import type { StickerName, StickerSpec } from './sticker-registry'
import { cn } from '@/shared/lib/utils'
import { m, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { POP_SPRING } from './motion'
import { STICKERS } from './sticker-registry'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

interface StickerProps {
  name: StickerName
  /** Square size in CSS px, reserved before anything loads (no layout shift). */
  size?: number
  /** Animated stickers: true loops while on screen; a number plays that many times. Default 1. */
  plays?: true | number
  /** Change it to play again (a new success, a new attempt). Reuses the downloaded file. */
  playKey?: number
  /**
   * Entrance. 'fade': 160 ms crossfade (default). 'pop': the success check pop, the
   * only bouncy spring in the app.
   */
  entrance?: 'fade' | 'pop'
  className?: string
}

const REDUCED = '(prefers-reduced-motion: reduce)'

/**
 * Telegram-style sticker (animated emoji, as Walt uses on onboarding and states).
 *
 * - Lazy: a still loads like any image (2-5 KB). An animated one shows its poster
 *   (3-5 KB) first and downloads the animation (150-215 KB) only when it is on
 *   screen, the Mini App is visible and motion is allowed.
 * - Play count: animated WebP loops forever, so each play gets a fresh object URL
 *   (restarts the animation) and the poster comes back after `ms * plays`.
 * - Off screen or hidden: back to the poster (no decoding in the background).
 * - prefers-reduced-motion (live): the poster or the still only; no float.
 * - Decorative (aria-hidden): the screen's text carries the meaning.
 */
export function Sticker({ name, size = 120, plays = 1, playKey = 0, entrance = 'fade', className }: StickerProps) {
  const spec: StickerSpec = STICKERS[name]
  const reduced = useReducedMotion()
  const enter = entrance === 'pop' && !reduced
    ? { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 }, transition: POP_SPRING }
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.16, ease: 'easeOut' } as const }

  return (
    <m.div
      key={`${name}-${entrance === 'pop' ? playKey : 0}`}
      aria-hidden
      {...enter}
      className={cn('relative shrink-0 select-none', className)}
      style={{ width: size, height: size }}
    >
      {spec.kind === 'still'
        ? <StillSticker src={spec.src} />
        : <AnimatedSticker spec={spec} plays={plays} playKey={playKey} />}
    </m.div>
  )
}

function StillSticker({ src }: { src: string }) {
  const pauseRef = useOffscreenPause<HTMLDivElement>()
  return (
    <div ref={pauseRef} className="ill-float size-full">
      <img src={src} alt="" draggable={false} decoding="async" className="size-full" />
    </div>
  )
}

function AnimatedSticker({ spec, plays, playKey }: {
  spec: Extract<StickerSpec, { kind: 'animated' }>
  plays: true | number
  playKey: number
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [frameUrl, setFrameUrl] = useState<string | null>(null)

  useEffect(() => {
    const box = boxRef.current
    if (!box)
      return
    let cancelled = false
    let inView = false
    let left = plays === true ? Infinity : plays
    let blob: Promise<Blob> | null = null
    let url: string | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const reducedQuery = window.matchMedia(REDUCED)

    function stop() {
      clearTimeout(timer)
      timer = undefined
      if (url) {
        URL.revokeObjectURL(url)
        url = null
      }
      if (!cancelled)
        setFrameUrl(null)
    }

    function playOnce() {
      blob ??= fetch(spec.src).then((r) => {
        if (!r.ok)
          throw new Error(`HTTP ${r.status}`)
        return r.blob()
      })
      blob.then((b) => {
        if (cancelled || !canPlay())
          return
        if (url)
          URL.revokeObjectURL(url)
        url = URL.createObjectURL(b) // a new URL restarts the animation
        setFrameUrl(url)
        timer = setTimeout(() => {
          left -= 1
          if (left > 0)
            playOnce()
          else
            stop()
        }, spec.ms)
      }).catch((error) => {
        // A missing sticker never breaks the screen: the poster stays.
        console.warn('[sticker] could not load', spec.src, error)
      })
    }

    function canPlay() {
      return inView && document.visibilityState === 'visible' && !reducedQuery.matches && left > 0
    }

    function sync() {
      if (canPlay()) {
        if (!timer)
          playOnce()
      }
      else if (timer) {
        // Interrupted: a finite count does not resume mid-way (Walt-like: once is enough).
        if (plays !== true)
          left = 0
        stop()
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      sync()
    })
    observer.observe(box)
    document.addEventListener('visibilitychange', sync)
    reducedQuery.addEventListener('change', sync)
    return () => {
      cancelled = true
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reducedQuery.removeEventListener('change', sync)
      clearTimeout(timer)
      if (url)
        URL.revokeObjectURL(url)
    }
    // playKey: a new key starts a new play cycle (the blob is cached by the browser).
  }, [spec.src, spec.ms, plays, playKey])

  return (
    <div ref={boxRef} className="relative size-full">
      <img src={spec.poster} alt="" draggable={false} decoding="async" className="absolute inset-0 size-full" />
      {frameUrl && <img src={frameUrl} alt="" draggable={false} className="absolute inset-0 size-full" />}
    </div>
  )
}
