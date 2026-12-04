import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { m, useReducedMotion } from 'motion/react'

/** Muted app tiles of the stylised home screen (no real app's artwork). */
const TILES = [
  ['#5ac8fa', '#ff9f0a', '#34c759', '#af52de'],
  ['#ff375f', '#64d2ff', '#ffd60a', '#30b0c7'],
  ['#bf5af2', '#ff6482', '#32d74b', '#0a84ff'],
  ['#ff9f0a', '#5e5ce6', '#66d4cf', '#ff453a'],
] as const

/** The Gasless app icon: our bolt on the brand blue. */
function GaslessIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 60 60" style={{ width: size, height: size }} aria-hidden>
      <defs>
        <linearGradient id="gl-icon-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4cb4ff" />
          <stop offset="1" stopColor="#1677e8" />
        </linearGradient>
      </defs>
      <rect width="60" height="60" rx="14" fill="url(#gl-icon-bg)" />
      <path d="M33.6 10.5 17 32.6h10.6l-2.5 16.9L42.4 26.6H31.6l2-16.1Z" fill="#fff" />
    </svg>
  )
}

/** Dock glyph tile: a filled square with a simple white mark. */
function DockTile({ color, children }: { color: string, children?: ReactNode }) {
  return (
    <span className="flex size-[50px] items-center justify-center rounded-[13px]" style={{ background: color }}>
      {children}
    </span>
  )
}

/**
 * "Add to Home Screen" art (Walt shows a home-screen mockup with its app in
 * the dock): a stylised iPhone home screen, cropped at the top, with muted
 * app tiles and the real Gasless icon in the dock, highlighted. Own drawing,
 * no real apps' artwork. The icon pulses gently once the art is in
 * (still under reduced motion). Decorative.
 */
export function HomeScreenArt({ className }: { className?: string }) {
  const reduced = useReducedMotion()
  return (
    // Cut at the top only (the phone runs under the header); the shadow stays.
    <div aria-hidden className={cn('relative h-full min-h-[420px] w-[300px]', className)} style={{ clipPath: 'inset(0 -60px -80px -60px)' }}>
      {/* The phone, its top cut off by the page edge. */}
      <div className="absolute inset-x-0 bottom-0 h-[620px] rounded-[48px] bg-[#0d0f14] p-[9px] shadow-[0_36px_48px_-18px_rgb(0_40_120/0.45)]">
        <div className="relative size-full overflow-hidden rounded-[40px] bg-[linear-gradient(160deg,#9ad8ff_0%,#3d9cf0_45%,#2564d8_100%)]">
          <div className="absolute inset-x-0 top-[210px] grid grid-cols-4 justify-items-center gap-y-5 px-5">
            {TILES.flat().map((c, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <span key={i} className="flex flex-col items-center gap-1.5">
                <span className="size-[50px] rounded-[13px] opacity-90" style={{ background: `linear-gradient(160deg, ${c}, color-mix(in srgb, ${c} 70%, #000))` }} />
                <span className="h-[5px] w-9 rounded-full bg-white/45" />
              </span>
            ))}
          </div>
          {/* Dock: three neutral tiles and Gasless. */}
          <div className="absolute inset-x-3 bottom-3 flex h-[74px] items-center justify-around rounded-[30px] bg-white/25 px-2 backdrop-blur-md">
            <DockTile color="#34c759" />
            <DockTile color="#f2f2f7" />
            <DockTile color="#5ac8fa" />
            <m.span
              className="relative rounded-[15px] shadow-[0_0_0_3px_rgb(255_255_255/0.9),0_8px_24px_rgb(0_60_160/0.45)]"
              initial={reduced ? false : { scale: 0.6, opacity: 0 }}
              animate={reduced ? undefined : { scale: [0.6, 1.12, 1], opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
            >
              <GaslessIcon size={52} />
            </m.span>
          </div>
        </div>
      </div>
    </div>
  )
}
