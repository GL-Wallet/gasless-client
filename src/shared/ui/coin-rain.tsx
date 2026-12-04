import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

/** Coins in one rain and how long it lasts (delight pack: ≤ 1.2 s, ~14 coins). */
export const COIN_COUNT = 14
export const COIN_RAIN_MS = 1200

interface Coin { left: number, delay: number, duration: number, size: number, spin: number, drift: number }

function makeCoins(seed: number): Coin[] {
  // Deterministic per rain, so a re-render never reshuffles coins mid-fall.
  let x = seed % 2147483647 || 1
  const rnd = () => {
    x = (x * 48271) % 2147483647
    return x / 2147483647
  }
  return Array.from({ length: COIN_COUNT }, () => {
    const duration = 700 + rnd() * 400
    return {
      left: 4 + rnd() * 92,
      delay: rnd() * (COIN_RAIN_MS - duration),
      duration,
      size: 22 + rnd() * 14,
      spin: (rnd() > 0.5 ? 1 : -1) * (180 + rnd() * 360),
      drift: (rnd() - 0.5) * 40,
    }
  })
}

/**
 * "Money arrived" coin rain: a full-screen, click-through overlay of ~14 USDT
 * coins falling for ≤ 1.2 s. Transforms and opacity only (GPU), then it unmounts.
 * Change `playKey` (e.g. to the tx id) to play it again; null shows nothing.
 * Used on Home (a new incoming transfer) and on Receive (deposit received).
 */
export function CoinRain({ playKey, onDone }: { playKey: string | number | null, onDone?: () => void }) {
  const [active, setActive] = useState<string | number | null>(null)
  useEffect(() => {
    if (playKey === null)
      return
    setActive(playKey)
    const id = window.setTimeout(() => {
      setActive(null)
      onDone?.()
    }, COIN_RAIN_MS + 50)
    return () => window.clearTimeout(id)
    // onDone is a callback prop; the rain restarts only on a new key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playKey])
  const seed = useMemo(() => {
    const s = String(active ?? '')
    let h = 7
    for (let i = 0; i < s.length; i++)
      h = (h * 31 + s.charCodeAt(i)) >>> 0
    return h
  }, [active])
  const coins = useMemo(() => makeCoins(seed), [seed])
  if (active === null)
    return null
  return createPortal(
    <div aria-hidden data-testid="coin-rain" className="coin-rain">
      {coins.map((c, i) => (
        <img
          // eslint-disable-next-line react/no-array-index-key -- a fixed set of coins per rain
          key={`${active}-${i}`}
          src="/icons/usdt.png"
          alt=""
          className="coin-rain__coin"
          style={{
            'left': `${c.left}%`,
            'width': c.size,
            'height': c.size,
            'animationDelay': `${c.delay}ms`,
            'animationDuration': `${c.duration}ms`,
            '--coin-spin': `${c.spin}deg`,
            '--coin-drift': `${c.drift}px`,
          } as React.CSSProperties}
        />
      ))}
    </div>,
    document.body,
  )
}
