import { cn } from '@/shared/lib/utils'
import goldB from './hero/gold-b.webp'
import trxA from './hero/trx-a.webp'
import trxB from './hero/trx-b.webp'
import usdtA from './hero/usdt-a.webp'
import usdtC from './hero/usdt-c.webp'

/**
 * Coins of the welcome scene (our own Blender renders: the green T coin for
 * USDT, the red bolt coin for TRX, the gold G for Gasless). Five different
 * coins, five sizes (64-180 pt), five angles, so nothing reads as mirrored.
 * Positions are in screen units so the scene fills any phone: x (the centre)
 * in % of the width, y (the top) in % of the height, size in px at 390 pt.
 * All renders are sharp (no CSS blur): depth comes from size and from the
 * parallax distance (`depth`): far coins arrive from further and float less.
 */
const COINS = [
  { src: usdtA, x: 27, y: 4, size: 180, depth: 0, delay: 0, dur: 5.6 },
  { src: trxA, x: 90, y: 21, size: 140, depth: 1, delay: -1.7, dur: 4.8 },
  { src: goldB, x: 9, y: 37, size: 64, depth: 3, delay: -3.1, dur: 4.2 },
  { src: trxB, x: 13, y: 61, size: 104, depth: 2, delay: -2.3, dur: 5.2 },
  { src: usdtC, x: 85, y: 62, size: 84, depth: 2, delay: -0.9, dur: 4.5 },
] as const

const SPARKS = [
  { x: 72, y: 9, size: 20, delay: 0 },
  { x: 30, y: 66, size: 14, delay: -1.2 },
  { x: 22, y: 30, size: 11, delay: -2.4 },
  { x: 74, y: 74, size: 13, delay: -0.6 },
] as const

// Fetch and decode the coins as soon as the app bundle runs (behind the
// splash), so the welcome paints its scene in the first frame.
if (typeof Image !== 'undefined') {
  for (const src of new Set(COINS.map(c => c.src))) {
    const img = new Image()
    img.src = src
    void img.decode?.().catch(() => {})
  }
}

/**
 * Full-bleed welcome scene (Walt pattern, own art): five 3D coins at
 * different depths around the title, bleeding off both edges, a few
 * sparkles. Motion: a parallax-in on mount (each coin drifts 16-40 pt into
 * place over 700 ms, near coins first; transform only, so the first frame
 * already shows every coin) and a slow idle float (+-6 pt, +-4 deg, 4-6 s,
 * staggered). Both are off under reduced motion. Decorative.
 */
export function WelcomeHero({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none fixed inset-0 overflow-hidden', className)}>
      {/* A 240 pt soft glow behind the title, so it reads as the brightest place. */}
      <div className="absolute left-1/2 top-[45%] size-[240px] -translate-x-1/2 -translate-y-1/2 scale-x-150 rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.2),transparent)]" />
      {COINS.map(coin => (
        <div
          key={coin.src}
          className="gl-coin-in absolute"
          style={{
            left: `calc(${coin.x}% - ${coin.size / 2}px)`,
            top: `${coin.y}%`,
            width: coin.size,
            ['--gl-coin-from' as string]: `${(coin.x < 50 ? -1 : 1) * (10 + coin.depth * 6)}px ${16 + coin.depth * 8}px`,
            animationDelay: `${coin.depth * 60}ms`,
          }}
        >
          <img
            src={coin.src}
            alt=""
            draggable={false}
            decoding="sync"
            className="gl-float block w-full select-none"
            style={{ animationDelay: `${coin.delay}s`, animationDuration: `${coin.dur}s` }}
          />
        </div>
      ))}
      {SPARKS.map(s => (
        <svg
          key={`${s.x}-${s.y}`}
          viewBox="0 0 24 24"
          className="gl-twinkle absolute"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        >
          <path d="M12 0c.9 6.4 2.6 9.6 12 12-9.4 2.4-11.1 5.6-12 12-.9-6.4-2.6-9.6-12-12 9.4-2.4 11.1-5.6 12-12Z" fill="#fff" />
        </svg>
      ))}
    </div>
  )
}
