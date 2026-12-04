import { cn } from '@/shared/lib/utils'

/**
 * Full-bleed sky of the blue hero screens (welcome, add to home; Walt): the
 * welcome gradient (deeper at the top, lighter towards the buttons) and a
 * soft white glow behind the focal point. Fixed under MainLayout's padding,
 * behind the content. Decorative.
 */
export function HeroBackdrop({ glowTop = '45%', glowSize = 240, className }: {
  /** Vertical centre of the glow, as a CSS length. */
  glowTop?: string
  /** Glow diameter in px (stretched 1.5x sideways). */
  glowSize?: number
  className?: string
}) {
  return (
    <div aria-hidden className={cn('pointer-events-none fixed inset-0 -z-[5] overflow-hidden bg-[image:var(--gl-welcome-grad)]', className)}>
      <div
        className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 scale-x-150 rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.2),transparent)]"
        style={{ top: glowTop, width: glowSize, height: glowSize }}
      />
    </div>
  )
}
