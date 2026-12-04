import type { LucideIcon } from 'lucide-react'
import { useReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Calendar, Camera, Cloud, Compass, Gamepad2, Heart, Image, Map, MessageCircle, Music, NotebookPen, Phone, Settings, ShoppingBag, Timer } from 'lucide-react'
import { m } from 'motion/react'

/**
 * Generic app icons of the stylised home screen: a white system glyph on a
 * two-stop gradient, a 22% squircle radius and a short label. No real app's
 * artwork or name.
 */
const APPS: ReadonlyArray<{ label: string, icon: LucideIcon, from: string, to: string }> = [
  { label: 'Calendar', icon: Calendar, from: '#ff6b6b', to: '#e8364f' },
  { label: 'Photos', icon: Image, from: '#ffcf5c', to: '#ff8a3d' },
  { label: 'Camera', icon: Camera, from: '#8e8e93', to: '#4a4a4f' },
  { label: 'Weather', icon: Cloud, from: '#7cc8ff', to: '#2f7ff0' },
  { label: 'Maps', icon: Map, from: '#7ee08a', to: '#2fb457' },
  { label: 'Music', icon: Music, from: '#ff7aa2', to: '#f2335f' },
  { label: 'Notes', icon: NotebookPen, from: '#ffe27a', to: '#f5b819' },
  { label: 'Clock', icon: Timer, from: '#3a3a3c', to: '#111113' },
  { label: 'Health', icon: Heart, from: '#ff8db0', to: '#ff375f' },
  { label: 'Store', icon: ShoppingBag, from: '#9c8cff', to: '#5e5ce6' },
  { label: 'Games', icon: Gamepad2, from: '#6fe0d8', to: '#21a9a0' },
  { label: 'Settings', icon: Settings, from: '#aeb0b8', to: '#6e7079' },
]

const DOCK: ReadonlyArray<{ key: string, icon: LucideIcon, from: string, to: string }> = [
  { key: 'phone', icon: Phone, from: '#6be27b', to: '#28b446' },
  { key: 'browser', icon: Compass, from: '#7cc8ff', to: '#1c7cf0' },
  { key: 'messages', icon: MessageCircle, from: '#6be27b', to: '#28b446' },
]

/** One generic app icon, 50 pt, 22% squircle (11 pt). */
function AppIcon({ icon: Icon, from, to }: { icon: LucideIcon, from: string, to: string }) {
  return (
    <span
      className="relative flex size-[50px] items-center justify-center overflow-hidden rounded-[11px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-1px_0_rgb(0_0_0/0.12),0_2px_6px_rgb(0_30_90/0.25)]"
      style={{ background: `linear-gradient(180deg, ${from}, ${to})` }}
    >
      {/* Gloss: a soft light from the top, like iOS icon lighting. */}
      <span className="absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(180deg,rgb(255_255_255/0.32),rgb(255_255_255/0))]" />
      <Icon className="relative size-[26px] drop-shadow-[0_1px_1px_rgb(0_0_0/0.2)]" strokeWidth={2} />
    </span>
  )
}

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
      <rect width="60" height="60" rx="13.2" fill="url(#gl-icon-bg)" />
      <path d="M33.6 10.5 17 32.6h10.6l-2.5 16.9L42.4 26.6H31.6l2-16.1Z" fill="#fff" />
    </svg>
  )
}

/**
 * "Add to Home Screen" art (Walt shows a home-screen mockup with its app in
 * the dock): a stylised iPhone home screen whose top fades out over 60 pt,
 * with generic labelled app icons and the real Gasless icon in the dock.
 * Own drawing, no real apps' artwork. Motion: the Gasless icon drops into
 * the dock on a ~400 ms spring (one 1.08 overshoot), then a soft ring pulses
 * around it (still under reduced motion). Decorative.
 */
export function HomeScreenArt({ className }: { className?: string }) {
  const reduced = useReducedMotion()
  return (
    // The top fades into the sky over 120 pt instead of a hard cut; the shadow stays.
    <div
      aria-hidden
      className={cn('relative h-full min-h-[400px] w-[300px]', className)}
      style={{ maskImage: 'linear-gradient(180deg, transparent 0, #000 120px)', WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 120px)' }}
    >
      <div className="absolute inset-x-0 bottom-0 h-[620px] rounded-[48px] bg-[#0d0f14] p-[9px] shadow-[0_36px_48px_-18px_rgb(0_40_120/0.45)]">
        <div className="relative size-full overflow-hidden rounded-[40px] bg-[linear-gradient(160deg,#9ad8ff_0%,#3d9cf0_45%,#2564d8_100%)]">
          <div className="absolute inset-x-0 top-[196px] grid grid-cols-4 justify-items-center gap-y-4 px-4">
            {APPS.map(app => (
              <span key={app.label} className="flex flex-col items-center gap-1">
                <AppIcon {...app} />
                <span className="leading-none text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]" style={{ fontSize: 9 }}>{app.label}</span>
              </span>
            ))}
          </div>
          {/* Dock: three generic apps and Gasless. */}
          <div className="absolute inset-x-3 bottom-3 flex h-[74px] items-center justify-around rounded-[30px] bg-white/25 px-2 shadow-[inset_0_0.5px_0_rgb(255_255_255/0.5)] backdrop-blur-[20px] backdrop-saturate-150">
            {DOCK.map(({ key, ...app }) => <AppIcon key={key} {...app} />)}
            <span className="relative">
              {!reduced && (
                <span className="absolute inset-0 animate-[gl-ring_2.4s_ease-out_1s_infinite] rounded-[13px] ring-2 ring-white/80" />
              )}
              <m.span
                className="relative block rounded-[13px] shadow-[0_0_0_3px_rgb(255_255_255/0.9),0_8px_24px_rgb(0_60_160/0.45)]"
                initial={reduced ? false : { y: -120, scale: 1 }}
                // Drops in, lands with a 1.08 overshoot, then pulses 1 → 1.06
                // twice (1.2 s each) so the eye finds it.
                animate={reduced ? undefined : { y: 0, scale: [1, 1.08, 1, 1.06, 1, 1.06, 1] }}
                transition={{ delay: 0.4, y: { type: 'spring', stiffness: 420, damping: 22, delay: 0.4 }, scale: { delay: 0.65, duration: 2.7, times: [0, 0.11, 0.22, 0.44, 0.66, 0.88, 1], ease: 'easeInOut' } }}
              >
                <GaslessIcon size={50} />
              </m.span>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
