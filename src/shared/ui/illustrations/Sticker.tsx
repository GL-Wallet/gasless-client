import type { StickerName } from './sticker-registry'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { STICKERS } from './sticker-registry'

/** Walt-like sizes: 120 pt for states and steps, 160 pt for hero moments. */
export const STICKER_SIZE = { default: 120, hero: 160 } as const

/** Pause between gentle loops (the poster rests), so the sticker never fidgets. */
const REST_MS = 2500

interface StickerProps {
  name: StickerName
  /** Square size in CSS px, reserved before anything loads (no layout shift). Default 120. */
  size?: number
  /**
   * 'gentle' (default): play once, then rest on the first frame for 2.5 s and play
   * again, while on screen. 'once': play once, then rest.
   */
  loop?: 'gentle' | 'once'
  /** Change it to play again now (a new success, a retry). Reuses the downloaded file. */
  playKey?: number
  className?: string
}

/**
 * Perf budget: at most this many stickers animate at once; the rest keep their still
 * frame and start when a slot frees up (each animated WebP decodes every frame).
 */
const MAX_PLAYING = 2
/** A 'gentle' loop rests on its still after this many plays, until it re-enters the screen. */
const MAX_GENTLE_PLAYS = 3
let playingNow = 0
const waiting = new Set<() => void>()
function acquireSlot() {
  if (playingNow >= MAX_PLAYING)
    return false
  playingNow++
  return true
}
function releaseSlot() {
  playingNow = Math.max(0, playingNow - 1)
  for (const wake of [...waiting]) {
    if (playingNow >= MAX_PLAYING)
      break
    waiting.delete(wake)
    wake()
  }
}

/** One download per file per session; a failed fetch is dropped so a later play retries. */
const blobCache = new Map<string, Promise<Blob>>()
function getBlob(src: string) {
  let p = blobCache.get(src)
  if (!p) {
    p = fetch(src).then((r) => {
      if (!r.ok)
        throw new Error(`HTTP ${r.status}`)
      return r.blob()
    })
    p.catch(() => blobCache.delete(src))
    blobCache.set(src, p)
  }
  return p
}

/**
 * A Telegram animated emoji sticker (self-hosted, public/stickers/tg/):
 * animated WebP 240 px (320 px hero) with a still first frame (sticker-registry.ts).
 *
 * Rendering rule: the sticker sits alone on the plain background (no card, tile
 * or backdrop), centred, 120 pt (160 pt on hero moments). In a TGUI Placeholder
 * it goes in the image slot (children).
 *
 * - Lazy: the still first frame (3-10 KB) shows at once; the animation
 *   (60-285 KB, once per session) downloads only when the sticker is on screen,
 *   the Mini App is visible and motion is allowed.
 * - Each play gets a fresh object URL (restarts the animation); the still returns
 *   `ms` after the animation is decoded, so no frames are cut off.
 * - Off screen or hidden: back to the still, nothing decodes in the background.
 * - Always animates: the OS reduce-motion setting is ignored (KEEP-LIST M11).
 * - Decorative (aria-hidden): the screen's text carries the meaning.
 */
export function Sticker({ name, size = STICKER_SIZE.default, loop = 'gentle', playKey = 0, className }: StickerProps) {
  const spec = STICKERS[name]
  const boxRef = useRef<HTMLDivElement>(null)
  const onFrameLoadRef = useRef<() => void>(() => {})
  const onFrameErrorRef = useRef<() => void>(() => {})
  const [frameUrl, setFrameUrl] = useState<string | null>(null)
  // The animation is decoded and visible: hide the still under it (frames have alpha).
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const box = boxRef.current
    if (!box)
      return
    setFrameUrl(null)
    setLoaded(false)
    let cancelled = false
    let inView = false
    let playing = false // set synchronously: a second event during the download is a no-op
    let gen = 0 // play token: a stale download never shows after stop()
    let done = false // 'once' has played
    let url: string | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let slot = false // holds one of the MAX_PLAYING slots
    let plays = 0

    const canPlay = () => inView && document.visibilityState === 'visible' && !prefersReducedMotion() && !done

    function hide() {
      if (slot) {
        slot = false
        releaseSlot()
      }
      if (url) {
        URL.revokeObjectURL(url)
        url = null
      }
      if (!cancelled) {
        setFrameUrl(null)
        setLoaded(false)
      }
    }

    function stop() {
      playing = false
      gen += 1
      clearTimeout(timer)
      timer = undefined
      hide()
    }

    function play() {
      if (!slot) {
        if (!acquireSlot()) {
          // Not playing until a slot frees up (sync() then starts it).
          playing = false
          waiting.add(sync)
          return
        }
        slot = true
        waiting.delete(sync)
      }
      playing = true
      const id = ++gen
      getBlob(spec.src).then((b) => {
        if (cancelled || !playing || id !== gen)
          return
        if (!canPlay()) {
          stop()
          return
        }
        if (url)
          URL.revokeObjectURL(url)
        url = URL.createObjectURL(b) // a new URL restarts the animation
        setFrameUrl(url)
      }).catch((error) => {
        playing = false
        if (slot) {
          slot = false
          releaseSlot()
        }
        // A missing sticker never breaks the screen: the still stays.
        console.warn('[sticker] could not load', spec.src, error)
      })
    }

    // A blob that fails to decode ends the play (the still stays), so a later sync can retry.
    onFrameErrorRef.current = stop

    // Count one play from the moment the animation is decoded and shown.
    onFrameLoadRef.current = () => {
      if (!playing)
        return
      setLoaded(true)
      clearTimeout(timer)
      timer = setTimeout(() => {
        hide()
        plays++
        if (loop === 'once' || plays >= MAX_GENTLE_PLAYS) {
          done = true
          playing = false
          return
        }
        timer = setTimeout(() => (canPlay() ? play() : stop()), REST_MS)
      }, spec.ms)
    }

    function sync() {
      if (canPlay()) {
        if (!playing)
          play()
      }
      else if (playing) {
        stop()
      }
    }

    const observer = new IntersectionObserver((entries) => {
      const wasInView = inView
      inView = entries[entries.length - 1].isIntersecting // the latest state wins
      // Back on screen: a rested gentle loop plays again.
      if (inView && !wasInView && loop === 'gentle' && done) {
        done = false
        plays = 0
      }
      sync()
    })
    observer.observe(box)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelled = true
      waiting.delete(sync)
      if (slot) {
        slot = false
        releaseSlot()
      }
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      clearTimeout(timer)
      onFrameLoadRef.current = () => {}
      onFrameErrorRef.current = () => {}
      if (url)
        URL.revokeObjectURL(url)
    }
    // playKey: a new key starts again from the first play.
  }, [spec.src, spec.ms, loop, playKey])

  return (
    <m.div
      ref={boxRef}
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={cn('relative mx-auto shrink-0 select-none', className)}
      style={{ width: size, height: size }}
    >
      <img src={spec.poster} alt="" width={size} height={size} draggable={false} decoding="async" className={cn('absolute inset-0 size-full', loaded && 'opacity-0')} />
      {frameUrl && (
        <img
          src={frameUrl}
          alt=""
          width={size}
          height={size}
          draggable={false}
          onLoad={() => onFrameLoadRef.current()}
          onError={() => onFrameErrorRef.current()}
          className="absolute inset-0 size-full"
        />
      )}
    </m.div>
  )
}
