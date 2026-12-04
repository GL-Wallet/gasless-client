import type { ReactNode } from 'react'
import { SPRING } from '@/shared/lib/motion'
import { GoldStars } from '@/shared/ui/illustration'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { Subheadline } from '@telegram-apps/telegram-ui'
import { animate, m } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Trans } from 'react-i18next'
import { afterBootSplash } from './after-boot-splash'

/** The splash's logo (index.html `.glb-l`: the logo's own 256 x 134 box at 200 x 105). */
const LOGO_BOX = '60 120 256 134'

const accent = <span className="text-ds-accent" />
const green = <span className="text-ds-success-fill" />

/**
 * Welcome hero, splash continuity: the original logo with the splash's gold
 * stars starts exactly where the splash drew it (`--gl-top`, 47% of the
 * viewport) and glides up into place as the splash hands over; three glass
 * cards (one centred stack, equal width) preview the product, pop in one by
 * one and then drift. The card copy is illustrative and honest: example
 * amounts, and the fee claim matches /fees/range for an active wallet.
 */
export function WelcomeHero() {
  const { theme } = useTheme()
  const logoRef = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)

  useLayoutEffect(() => {
    const el = logoRef.current
    if (!el)
      return
    // The splash's own measure (index.html sets --gl-top the same way).
    const splashTop = Math.round(window.innerHeight * 0.47 - 52.5)
    const from = splashTop - el.getBoundingClientRect().top
    el.style.transform = `translateY(${from}px)`
    let controls: { stop: () => void } | undefined
    const cancel = afterBootSplash(() => {
      controls = animate(el, { y: [from, 0] }, { type: 'spring', stiffness: 140, damping: 22, mass: 1, delay: 0.2 })
      setShown(true)
    })
    return () => {
      cancel()
      controls?.stop()
    }
  }, [])

  const Logo = theme === 'dark' ? LogoDark : LogoLight
  return (
    <div className="flex w-full flex-col items-center gap-7">
      <div ref={logoRef} className="relative h-[105px] w-[200px] will-change-transform">
        <GoldStars />
        <Logo viewBox={LOGO_BOX} className="relative block h-[105px] w-[200px]" />
      </div>
      <div className="flex w-full max-w-[288px] flex-col gap-2">
        <PreviewCard shown={shown} i={0} icon={<Sticker name={STICKER_FOR.sending} size={24} />}>
          <Trans i18nKey="onboarding.welcome.preview.send" defaults="Send 250 USDT · <k>fee ≈ $1</k>" components={{ k: accent }} />
        </PreviewCard>
        <PreviewCard shown={shown} i={1} icon={<span className="gl-welcome-in">+</span>}>
          <Trans i18nKey="onboarding.welcome.preview.received" defaults="<k>+500 USDT</k> received" components={{ k: green }} />
        </PreviewCard>
        <PreviewCard shown={shown} i={2} icon={<Sticker name="party-popper" size={24} />}>
          <Trans i18nKey="onboarding.welcome.preview.half" defaults="About <k>half</k> the usual fee" components={{ k: accent }} />
        </PreviewCard>
      </div>
    </div>
  )
}

function PreviewCard({ shown, i, icon, children }: { shown: boolean, i: number, icon: ReactNode, children: ReactNode }) {
  return (
    <m.div
      initial={{ opacity: 0, scale: 0.85, y: 14 }}
      animate={shown ? { opacity: 1, scale: 1, y: 0 } : undefined}
      transition={{ ...SPRING.pop, delay: 0.75 + i * 0.16 }}
    >
      <div className="gl-welcome-drift glass flex h-11 items-center gap-2.5 rounded-pill px-3.5" style={{ animationDelay: `${-i * 1.7}s` }}>
        <span className="flex size-6 flex-none items-center justify-center">{icon}</span>
        <Subheadline level="1" weight="2" Component="span" className="truncate">
          {children}
        </Subheadline>
      </div>
    </m.div>
  )
}
