import type { StickerName } from './sticker-registry'
import { cn } from '@/shared/lib/utils'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { STICKERS } from './sticker-registry'

/** Walt-like sizes: 120 pt for states and steps, 160 pt for hero moments. */
export const STICKER_SIZE = { default: 120, hero: 160 } as const

/** Pause between gentle loops (the poster rests), so the sticker never fidgets. */
const REST_MS = 2500

const REDUCED = '(prefers-reduced-motion: reduce)'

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
 * A Telegram-style animated sticker: Microsoft Fluent Emoji Animated (MIT),
 * animated WebP 256 px with a still first frame (sticker-registry.ts).
 *
 * Rendering rule: the sticker sits alone on the plain background (no card, tile
 * or backdrop), centred, 120 pt (160 pt on hero moments). In a TGUI Placeholder
 * it goes in the image slot (children).
 *
 * - Lazy: the still first frame (4-7 KB) shows at once; the animation
 *   (110-280 KB, once per session) downloads only when the sticker is on screen,
 *   the Mini App is visible and motion is allowed.
 * - Each play gets a fresh object URL (restarts the animation); the still returns
 *   `ms` after the animation is decoded, so no frames are cut off.
 * - Off screen or hidden: back to the still, nothing decodes in the background.
 * - prefers-reduced-motion (live): the still only.
 * - Decorative (aria-hidden): the screen's text carries the meaning.
 */
export function Sticker({ name, size = STICKER_SIZE.default, loop = 'gentle', playKey = 0, className }: StickerProps) {
  const spec = STICKERS[name]
  const boxRef = useRef<HTMLDivElement>(null)
  const onFrameLoadRef = useRef<() => void>(() => {})
  const [frameUrl, setFrameUrl] = useState<string | null>(null)

  useEffect(() => {
    const box = boxRef.current
    if (!box)
      return
    setFrameUrl(null)
    let cancelled = false
    let inView = false
    let playing = false // set synchronously: a second event during the download is a no-op
    let done = false // 'once' has played
    let url: string | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const reducedQuery = window.matchMedia(REDUCED)

    const canPlay = () => inView && document.visibilityState === 'visible' && !reducedQuery.matches && !done

    function hide() {
      if (url) {
        URL.revokeObjectURL(url)
        url = null
      }
      if (!cancelled)
        setFrameUrl(null)
    }

    function stop() {
      playing = false
      clearTimeout(timer)
      timer = undefined
      hide()
    }

    function play() {
      playing = true
      getBlob(spec.src).then((b) => {
        if (cancelled || !playing)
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
        // A missing sticker never breaks the screen: the still stays.
        console.warn('[sticker] could not load', spec.src, error)
      })
    }

    // Count one play from the moment the animation is decoded and shown.
    onFrameLoadRef.current = () => {
      if (!playing)
        return
      clearTimeout(timer)
      timer = setTimeout(() => {
        hide()
        if (loop === 'once') {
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
      onFrameLoadRef.current = () => {}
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
      <img src={spec.poster} alt="" width={size} height={size} draggable={false} decoding="async" className="absolute inset-0 size-full" />
      {frameUrl && (
        <img
          src={frameUrl}
          alt=""
          width={size}
          height={size}
          draggable={false}
          onLoad={() => onFrameLoadRef.current()}
          className="absolute inset-0 size-full"
        />
      )}
    </m.div>
  )
}
