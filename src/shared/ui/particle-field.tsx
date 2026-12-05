import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { perfClass } from '@/shared/lib/perf-class'
import { cn } from '@/shared/lib/utils'

/**
 * Alpha levels per frame. The twinkle is a ramp from 0 to 1, and canvas has no
 * per-shape alpha: quantising it into 8 fill passes turns "one fillStyle string +
 * one fill per dot" into "8 fills per frame" (measured on the seed-phrase screen:
 * 87 402 fills/s and 87 402 rgba() strings/s before, at a 33 ms p50 frame).
 * Eight steps of 1/8 are below what the eye reads as a jump on a 1.2 px dot.
 */
const BUCKETS = 8
const TAU = Math.PI * 2
/** One dot per this many CSS px² of canvas, at density 1 (unchanged: the look). */
const AREA_PER_DOT = 38
/** Ceiling by device class: the field is decorative, the budget is not. */
const MAX_DOTS = { low: 700, average: 1500, high: 2400 } as const
/** Low-perf devices paint at 30 Hz; the drift is 0.02 px/ms, so it reads the same. */
const MIN_FRAME_MS = { low: 32, average: 0, high: 0 } as const

/**
 * Telegram's spoiler: a field of tiny drifting dots that twinkle (the
 * hidden-text effect in chats), drawn on a canvas that fills its parent.
 * Dots take the current text colour. Pauses off screen and when the app is
 * hidden. Decorative (aria-hidden).
 *
 * Cost model (perf): the dot count follows the painted area and the device class
 * (perf-class.ts), the pixel ratio is capped at 2, and each frame issues 8 fills
 * for the whole field instead of one per dot.
 */
export function ParticleField({ density = 1, className }: { density?: number, className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx)
      return
    const reduced = prefersReducedMotion()
    const device = perfClass() ?? 'high'
    const maxDots = Math.round(MAX_DOTS[device] * density)
    const minFrame = MIN_FRAME_MS[device]
    let w = 0
    let h = 0
    let raf = 0
    let visible = true
    interface Dot { x: number, y: number, vx: number, vy: number, r: number, life: number, max: number }
    let dots: Dot[] = []
    // One index list per alpha bucket, reused every frame (no per-frame allocation).
    const buckets: number[][] = Array.from({ length: BUCKETS }, () => [])

    const spawn = (d: Partial<Dot> = {}): Dot => {
      const max = 900 + Math.random() * 1800
      const a = Math.random() * Math.PI * 2
      const speed = 0.006 + Math.random() * 0.012
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 0.6 + Math.random() * 0.6,
        life: Math.random() * max,
        max,
        ...d,
      }
    }

    // The dot colour follows the text colour, and Telegram can flip the theme while
    // the spoiler is on screen (`theme_changed`): read it on resize AND on a theme
    // change, never per frame (a getComputedStyle per frame is the cost this rewrite
    // exists to remove). Set once: the twinkle rides on globalAlpha, not on the colour.
    const readColor = () => {
      const rgb = getComputedStyle(canvas).color.match(/\d+(\.\d+)?/g)
      ctx.fillStyle = rgb ? `rgb(${rgb.slice(0, 3).join(',')})` : 'rgb(255,255,255)'
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = rect.width
      h = rect.height
      // 2, not 3: a 1 px dot is indistinguishable at 2x and the fill rate halves.
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      readColor()
      const count = Math.min(maxDots, Math.round(((w * h) / AREA_PER_DOT) * density))
      dots = Array.from({ length: count }, () => spawn())
    }

    const paint = () => {
      ctx.clearRect(0, 0, w, h)
      for (const b of buckets)
        b.length = 0
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i]
        // Fade in and out over each dot's life (twinkle), quantised into a bucket.
        const t = Math.sin(Math.PI * (d.life / d.max))
        buckets[Math.min(BUCKETS - 1, (t * BUCKETS) | 0)].push(i)
      }
      for (let b = 0; b < BUCKETS; b++) {
        const list = buckets[b]
        if (list.length === 0)
          continue
        ctx.globalAlpha = (b + 0.5) / BUCKETS
        ctx.beginPath()
        for (const i of list) {
          const d = dots[i]
          // moveTo first: arc() would otherwise draw a line in from the previous dot.
          ctx.moveTo(d.x + d.r, d.y)
          ctx.arc(d.x, d.y, d.r, 0, TAU)
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    // Telegram can flip the theme while the spoiler is on screen: re-read the text
    // colour and repaint once, instead of a getComputedStyle per frame.
    const themeWatch = typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver(() => {
          readColor()
          paint()
        })
    themeWatch?.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] })

    let last = performance.now()
    let lastPaint = 0
    const tick = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i]
        d.x += d.vx * dt
        d.y += d.vy * dt
        d.life += dt
        if (d.life >= d.max || d.x < -2 || d.x > w + 2 || d.y < -2 || d.y > h + 2)
          dots[i] = spawn({ life: 0 })
      }
      // Low-end: paint at 30 Hz. The dots still move with the real dt, so the
      // drift is identical, only the sampling is coarser.
      if (minFrame === 0 || now - lastPaint >= minFrame) {
        lastPaint = now
        paint()
      }
      if (visible)
        raf = requestAnimationFrame(tick)
    }

    resize()
    paint()
    const start = () => {
      cancelAnimationFrame(raf)
      if (reduced || !visible || document.visibilityState !== 'visible')
        return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const ro = new ResizeObserver(() => {
      resize()
      paint()
    })
    ro.observe(canvas)
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting
      start()
    })
    io.observe(canvas)
    document.addEventListener('visibilitychange', start)
    // (themeWatch is disconnected in the teardown below, with the listeners.)
    start()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      themeWatch?.disconnect()
      document.removeEventListener('visibilitychange', start)
    }
  }, [density])

  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 size-full', className)} />
}
