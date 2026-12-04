import { cn } from '@/shared/lib/utils'
import { GaslessMark } from './GaslessMark'
import { useOffscreenPause } from './useOffscreenPause'
import './illustrations.css'

interface HomeScreenMockupProps {
  className?: string
}

const ACCENT = 'var(--ds-accent)'

/**
 * "Add to Home Screen" visual for the Telegram-blue HeroSurface: a generic phone,
 * cropped at the top like Walt's, with abstract app tiles (no real app icons, no
 * Telegram or Apple marks) and the Gasless icon in the dock, softly pulsing. Our
 * own art, drawn in code; colours from button_color. Pair it with the SDK
 * addToHomeScreen() call (shared/lib/telegram/home-screen). Decorative.
 */
export function HomeScreenMockup({ className }: HomeScreenMockupProps) {
  const pauseRef = useOffscreenPause<HTMLDivElement>()
  const tile = 'aspect-square rounded-[24%] bg-white/30'
  return (
    <div ref={pauseRef} aria-hidden className={cn('relative mx-auto aspect-[10/12] w-[92%] max-w-[340px] overflow-hidden', className)}>
      {/* Phone, anchored to the bottom so its top is cropped */}
      <div className="absolute inset-x-[2%] bottom-[2%] aspect-[9/14] rounded-[16%/10%] bg-[#0b0d12] p-[3%] shadow-[0_0_0_1.5px_rgb(255_255_255/0.35)]">
        <div
          className="relative size-full overflow-hidden rounded-[13%/8.5%]"
          style={{ background: `linear-gradient(165deg, color-mix(in srgb, ${ACCENT} 30%, #ffffff) 0%, color-mix(in srgb, ${ACCENT} 70%, #ffffff) 45%, color-mix(in srgb, ${ACCENT} 75%, #000000) 100%)` }}
        >
          <div className="grid grid-cols-4 gap-x-[8%] gap-y-[6%] p-[9%] pt-[14%]">
            {Array.from({ length: 16 }, (_, i) => (
              <div key={i} className={tile} style={{ opacity: 0.6 + (i % 4) * 0.1 }} />
            ))}
          </div>
          {/* Dock */}
          <div className="absolute inset-x-[4%] bottom-[3%] grid grid-cols-4 gap-[8%] rounded-[26%/62%] bg-white/25 p-[4%] backdrop-blur-sm">
            {[0, 1, 2].map(i => <div key={i} className={tile} />)}
            <div className="relative aspect-square">
              <span className="ill-pulse absolute inset-0 rounded-[24%] bg-white/70" />
              <GaslessMark size={64} decorative className="relative size-full drop-shadow-[0_3px_6px_rgb(0_0_0/0.25)]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
