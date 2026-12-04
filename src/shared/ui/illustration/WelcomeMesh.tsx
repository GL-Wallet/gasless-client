import { cn } from '@/shared/lib/utils'

/**
 * Welcome background (GLASS-AND-LIFE H, Sendy reference): the page colour at the
 * top fading through light cyan into a saturated blue, shaped as an arc (an
 * elliptical radial, not a linear band). Theme-aware (dark fades from near
 * black). A slow 26 s drift, off under reduced motion. `data-ambient`: the hue
 * shifts towards violet while a FloatingSheet is open (glass.css).
 * Full-bleed and fixed behind the page content.
 */
export function WelcomeMesh({ className }: { className?: string }) {
  return (
    <div aria-hidden data-ambient className={cn('gl-mesh pointer-events-none fixed inset-0 -z-[5] overflow-hidden', className)}>
      <div className="gl-mesh__layer" />
    </div>
  )
}
