import { cn } from '@/shared/lib/utils'
import goldA from './hero/gold-a.webp'
import trxA from './hero/trx-a.webp'
import trxB from './hero/trx-b.webp'
import usdtA from './hero/usdt-a.webp'
import usdtB from './hero/usdt-b.webp'

/**
 * Coins of the welcome scene (our own Blender renders: the green T coin for
 * USDT, the red bolt coin for TRX, the gold G for Gasless). Positions are in
 * screen units so the scene fills any phone: x (the centre) in % of the
 * width, y (the top) in % of the height, size in px at 390 pt.
 * Smaller coins sit "further away": a touch of blur and less opacity.
 */
const COINS = [
  { src: usdtA, x: 36, y: 6, size: 172, depth: 0, delay: 0, flip: false },
  { src: trxB, x: 85, y: 19, size: 116, depth: 1, delay: -1.6, flip: false },
  { src: goldA, x: 12, y: 29, size: 84, depth: 2, delay: -3.1, flip: false },
  { src: trxA, x: 13, y: 57, size: 132, depth: 0, delay: -2.2, flip: false },
  { src: usdtB, x: 87, y: 55, size: 112, depth: 1, delay: -0.8, flip: false },
  // Under the title, so the band between it and the buttons is not empty.
  { src: goldA, x: 60, y: 66, size: 76, depth: 2, delay: -4.0, flip: true },
] as const

const SPARKS = [
  { x: 76, y: 10, size: 22, delay: 0 },
  { x: 30, y: 64, size: 16, delay: -1.2 },
  { x: 22, y: 21, size: 12, delay: -2.4 },
  { x: 80, y: 72, size: 14, delay: -0.6 },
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
 * Full-bleed welcome scene (Walt pattern, own art): six 3D coins at
 * different depths in a ring around the title (side coins show at least
 * 60% of their face; one sits under the title), a few sparkles and a slow
 * idle float (5-6.4 s loops; still under reduced motion). Decorative.
 */
export function WelcomeHero({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none fixed inset-0 overflow-hidden', className)}>
      {/* A 240 pt soft glow behind the title, so it reads as the brightest place. */}
      <div className="absolute left-1/2 top-[45%] size-[240px] -translate-x-1/2 -translate-y-1/2 scale-x-150 rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.2),transparent)]" />
      {COINS.map(coin => (
        <img
          key={`${coin.src}-${coin.x}`}
          src={coin.src}
          alt=""
          draggable={false}
          decoding="sync"
          className="gl-float absolute select-none"
          style={{
            left: `calc(${coin.x}% - ${coin.size / 2}px)`,
            top: `${coin.y}%`,
            width: coin.size,
            height: 'auto',
            filter: coin.depth === 2 ? 'blur(1.5px)' : coin.depth === 1 ? 'blur(0.4px)' : undefined,
            opacity: coin.depth === 2 ? 0.85 : 1,
            animationDelay: `${coin.delay}s`,
            animationDuration: `${5 + coin.depth * 0.7}s`,
            scale: coin.flip ? '-1 1' : undefined,
          }}
        />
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
