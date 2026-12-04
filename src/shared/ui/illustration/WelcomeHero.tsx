import { cn } from '@/shared/lib/utils'
import goldA from './hero/gold-a.webp'
import trxA from './hero/trx-a.webp'
import trxB from './hero/trx-b.webp'
import usdtA from './hero/usdt-a.webp'
import usdtB from './hero/usdt-b.webp'

/**
 * Coins of the welcome scene (our own Blender renders: the green T coin for
 * USDT, the red bolt coin for TRX, the gold G for Gasless). Positions are in
 * screen units so the scene fills any phone: x in % of the width (negative or
 * past 100 bleeds off the edge), y in % of the height, size in px at 390 pt.
 * Smaller coins sit "further away": a touch of blur and less opacity.
 */
const COINS = [
  { src: usdtA, x: 40, y: 6, size: 178, depth: 0, delay: 0 },
  { src: trxB, x: 96, y: 17, size: 128, depth: 1, delay: -1.6 },
  { src: goldA, x: 1, y: 27, size: 88, depth: 2, delay: -3.1 },
  { src: trxA, x: 4, y: 56, size: 150, depth: 0, delay: -2.2 },
  { src: usdtB, x: 94, y: 53, size: 118, depth: 1, delay: -0.8 },
] as const

const SPARKS = [
  { x: 78, y: 12, size: 22, delay: 0 },
  { x: 24, y: 62, size: 18, delay: -1.2 },
  { x: 14, y: 20, size: 12, delay: -2.4 },
  { x: 86, y: 68, size: 14, delay: -0.6 },
] as const

// Fetch and decode the coins as soon as the app bundle runs (behind the
// splash), so the welcome paints its scene in the first frame.
if (typeof Image !== 'undefined') {
  for (const { src } of COINS) {
    const img = new Image()
    img.src = src
    void img.decode?.().catch(() => {})
  }
}

/**
 * Full-bleed welcome scene (Walt pattern, own art): five 3D coins at
 * different depths bleeding off both edges, a few sparkles and a slow idle
 * float (5 s loop; still under reduced motion). Decorative, behind the content.
 */
export function WelcomeHero({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none fixed inset-0 overflow-hidden', className)}>
      {/* Soft glow behind the title, so it reads as the brightest place. */}
      <div className="absolute left-1/2 top-[44%] h-[46svh] w-[150%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(255_255_255/0.22),transparent)]" />
      {COINS.map(coin => (
        <img
          key={coin.src}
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
