import { cn } from '@/shared/lib/utils'
import { useEffect, useRef } from 'react'

const REDUCED = '(prefers-reduced-motion: reduce)'

/**
 * Telegram's spoiler: a field of tiny drifting dots that twinkle (the
 * hidden-text effect in chats), drawn on a canvas that fills its parent.
 * Dots take the current text colour. Pauses off screen and when the app is
 * hidden; a still field under reduced motion. Decorative (aria-hidden).
 */
export function ParticleField({ density = 1, className }: { density?: number, className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx)
      return
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const reduced = window.matchMedia(REDUCED).matches
    let w = 0
    let h = 0
    let raf = 0
    let visible = true
    let color = '255,255,255'
    interface Dot { x: number, y: number, vx: number, vy: number, r: number, life: number, max: number }
    let dots: Dot[] = []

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

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = rect.width
      h = rect.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const rgb = getComputedStyle(canvas).color.match(/\d+(\.\d+)?/g)
      if (rgb)
        color = rgb.slice(0, 3).join(',')
      const count = Math.round(((w * h) / 38) * density)
      dots = Array.from({ length: count }, () => spawn())
    }

    const paint = () => {
      ctx.clearRect(0, 0, w, h)
      for (const d of dots) {
        // Fade in and out over each dot's life (twinkle).
        const t = d.life / d.max
        const alpha = Math.sin(Math.PI * t)
        ctx.fillStyle = `rgba(${color},${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    let last = performance.now()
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
      paint()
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
    start()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', start)
    }
  }, [density])

  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 size-full', className)} />
}
