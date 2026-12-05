import { animate } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { GoldStars } from '@/shared/ui/illustration'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { NotificationStack } from './NotificationStack'

/** The splash's logo (index.html `.glb-l`: the logo's own 256 x 134 box at 200 x 105). */
const LOGO_BOX = '60 120 256 134'

/**
 * Welcome hero, splash continuity: the original logo with the splash's gold
 * stars starts exactly where the splash drew it (`--gl-top`, 47% of the
 * viewport) and glides up into place as the splash hands over (`play`); then
 * the live notification stack rises in under it, 24 pt below.
 */
export function WelcomeHero({ play }: { play: boolean }) {
  const { theme } = useTheme()
  const logoRef = useRef<HTMLDivElement>(null)
  const fromRef = useRef<number | null>(null)

  // Hold the logo on the splash's spot until the hand-over.
  useLayoutEffect(() => {
    const el = logoRef.current
    if (!el || fromRef.current !== null)
      return
    // The splash's own measure (index.html sets --gl-top the same way).
    const splashTop = Math.round(window.innerHeight * 0.47 - 52.5)
    fromRef.current = splashTop - el.getBoundingClientRect().top
    el.style.transform = `translateY(${fromRef.current}px)`
  }, [])

  useLayoutEffect(() => {
    const el = logoRef.current
    if (!el || !play || fromRef.current === null)
      return
    const controls = animate(el, { y: [fromRef.current, 0] }, { type: 'spring', stiffness: 170, damping: 24, mass: 1 })
    return () => controls.stop()
  }, [play])

  const Logo = theme === 'dark' ? LogoDark : LogoLight
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div ref={logoRef} className="relative h-[105px] w-[200px] will-change-transform">
        <GoldStars />
        <Logo viewBox={LOGO_BOX} className="gl-logo-bright relative block h-[105px] w-[200px]" />
      </div>
      <NotificationStack play={play} />
    </div>
  )
}
