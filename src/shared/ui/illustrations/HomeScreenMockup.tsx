import { cn } from '@/shared/lib/utils'
import { GaslessMark } from './GaslessMark'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

interface HomeScreenMockupProps {
  className?: string
}

/**
 * "Add to Home Screen" visual: a generic phone with abstract app tiles (no real
 * app icons) and the Gasless icon in the dock, pulsing. Our own art, drawn in
 * code. Pair it with the SDK addToHomeScreen() call (shared/lib/telegram/home-screen).
 * Decorative: the screen's text explains the action.
 */
export function HomeScreenMockup({ className }: HomeScreenMockupProps) {
  const pauseRef = useOffscreenPause<HTMLDivElement>()
  const tile = 'rounded-[22%] bg-white/25'
  return (
    <div ref={pauseRef} aria-hidden className={cn('relative mx-auto aspect-[9/14] w-[72%] max-w-[280px]', className)}>
      {/* Bezel */}
      <div className="absolute inset-0 rounded-[18%/12%] bg-[#0b0d12] p-[3.5%] shadow-[0_0_0_2px_var(--gl-bezel-ring,rgb(255_255_255/0.25)),0_24px_60px_rgb(0_0_0/0.35)]">
        {/* Wallpaper from the identity colours */}
        <div
          className="relative size-full overflow-hidden rounded-[15%/10%]"
          style={{ background: 'var(--gl-wallpaper, linear-gradient(160deg, var(--ds-accent), var(--ds-link)))' }}
        >
          <div className="grid grid-cols-4 gap-[7%] p-[9%] pt-[16%]">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className={cn('aspect-square', tile)} style={{ opacity: 0.55 + (i % 3) * 0.12 }} />
            ))}
          </div>
          {/* Dock */}
          <div className="absolute inset-x-[5%] bottom-[4%] grid grid-cols-4 gap-[7%] rounded-[28%/60%] bg-white/20 p-[4%] backdrop-blur-sm">
            {[0, 1, 2].map(i => <div key={i} className={cn('aspect-square', tile)} />)}
            <div className="relative aspect-square">
              <span className="ill-pulse absolute inset-0 rounded-[22%] bg-white" />
              <GaslessMark size={64} decorative className="relative size-full drop-shadow-[0_4px_8px_rgb(0_0_0/0.3)]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
