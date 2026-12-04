import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import { useMemo } from 'react'

/** FNV-1a over the string, then a xorshift stream: stable, fast, no crypto needed. */
function stream(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let x = h >>> 0 || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
}

/**
 * Deterministic identicon for an address: a mirrored 5x5 block pattern in one
 * hue on a soft tint of the same hue, in a circle. The same address always
 * draws the same picture, so people can recognise a recipient at a glance
 * (initials taken from an address meant nothing).
 */
export function Identicon({ value, size = 40, className }: { value: string, size?: number, className?: string }) {
  const { cells, hue } = useMemo(() => {
    const next = stream(value)
    const hue = Math.floor(next() * 360)
    const cells: Array<[number, number]> = []
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 3; x++) {
        if (next() < 0.5)
          continue
        cells.push([x, y])
        if (x < 2)
          cells.push([4 - x, y])
      }
    }
    return { cells, hue }
  }, [value])
  return (
    <svg
      aria-hidden
      viewBox="-1.5 -1.5 8 8"
      width={size}
      height={size}
      // Generated per address, so the hue cannot be a theme token: a soft tint
      // with a deep pattern in light, a deep tint with a soft pattern in dark.
      className={cn(
        'shrink-0 rounded-full [background:hsl(var(--id-h)_70%_88%)] dark:[background:hsl(var(--id-h)_38%_24%)]',
        className,
      )}
      style={{ '--id-h': hue } as CSSProperties}
    >
      {cells.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={1.02}
          height={1.02}
          className="[fill:hsl(var(--id-h)_62%_40%)] dark:[fill:hsl(var(--id-h)_72%_68%)]"
        />
      ))}
    </svg>
  )
}
