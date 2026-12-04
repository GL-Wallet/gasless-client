import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { DURATION, EASE_IOS, navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { useTheme } from '@/shared/ui/theme-provider'
import { m, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { paintHeroChrome } from './hero-color'

const TERMS_URL = import.meta.env.VITE_TERMS_URL as string | undefined
const PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL as string | undefined

/**
 * Welcome (Walt pattern, spec 012). Job: "what is this, and is it for me?"
 * Full-bleed gradient from the user's Telegram button colour, the coins, one
 * value line, one white pill. Telegram's header and bottom bar take the hero
 * colours so the screen bleeds to the edges.
 */
export function OnboardingPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const { theme } = useTheme()
  const reduced = useReducedMotion()
  const updateAppSettings = useAppSettingsStore(store => store.updateSettings)

  useEffect(() => {
    track('onboarding_viewed', { step: 'value' })
  }, [])

  // After MiniAppConfig's own chrome effect (it runs after ours on theme change).
  useEffect(() => {
    let restore: () => void = () => {}
    const frame = requestAnimationFrame(() => {
      restore = paintHeroChrome()
    })
    return () => {
      cancelAnimationFrame(frame)
      restore()
    }
  }, [theme])

  const onStart = () => {
    hapticImpact('light')
    // Navigate first: once isNewest is false, "/" would redirect on its own.
    navigateForward(wallet ? ROUTES.HOME : ROUTES.WALLET_SETUP)
    updateAppSettings({ isNewest: false })
  }

  const enter = (delay: number) => reduced
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: DURATION.base * 1.4, ease: EASE_IOS, delay },
      }

  const link = (url: string | undefined) => url
    ? (
        <button
          type="button"
          className="font-semibold text-ds-on-accent underline decoration-ds-on-accent/50 underline-offset-2"
          onClick={() => openExternalLink(url)}
        />
      )
    : <span className="font-semibold" />

  return (
    <div className="flex flex-1 flex-col text-ds-on-accent">
      {/* Full-bleed surface under MainLayout's padding (fixed, behind the content).
          The gradient reaches --ds-hero by 52% height, so all text below the coins
          sits on the dark end (button-text >= 4.5:1, tokens.css). */}
      <div
        aria-hidden
        className="fixed inset-0 -z-[5]"
        style={{ background: 'linear-gradient(180deg, var(--ds-hero-top) 0%, var(--ds-accent) 28%, var(--ds-hero) 52%)' }}
      />

      {/* The art owns the upper ~55% of the screen; the words sit under it. */}
      <div className="flex h-[50svh] flex-none items-end justify-center pb-4">
        <Sticker name={STICKER_FOR.welcome} size={160} />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-6 pt-2 text-center">
        <m.h1 className="max-w-[16ch] text-balance text-[34px] font-bold leading-[40px] tracking-[-0.02em]" {...enter(0.25)}>
          {t('onboarding.welcome.title', 'Send USDT on TRON in Telegram')}
        </m.h1>
        <m.p className="max-w-[30ch] text-body" {...enter(0.32)}>
          {t('onboarding.welcome.lead', 'Fee about $1, no hidden costs. Only you hold the keys.')}
        </m.p>
      </div>

      <m.div className="flex flex-col gap-3" {...enter(0.4)}>
        <m.button
          type="button"
          onClick={onStart}
          whileTap={{ scale: 0.97 }}
          transition={SPRING.press}
          className="h-[52px] w-full rounded-full bg-ds-on-accent text-headline text-ds-hero shadow-e2 outline-none focus-visible:ring-2 focus-visible:ring-ds-on-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ds-hero"
        >
          {wallet ? t('onboarding.welcome.continue', 'Continue') : t('onboarding.welcome.start', 'Get started')}
        </m.button>
        <p className="px-4 text-center text-footnote">
          <Trans
            i18nKey="onboarding.welcome.terms"
            defaults="By continuing, you agree to the <terms>Terms of Use</terms> and <privacy>Privacy Policy</privacy>."
            components={{ terms: link(TERMS_URL), privacy: link(PRIVACY_URL) }}
          />
        </p>
      </m.div>
    </div>
  )
}
