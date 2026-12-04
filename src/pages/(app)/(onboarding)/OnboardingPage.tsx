import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { HeroBackdrop, WelcomeHero } from '@/shared/ui/illustration'
import { Wordmark } from '@/shared/ui/logo/wordmark'
import { StepActions } from '@/shared/ui/step-actions'
import { useTheme } from '@/shared/ui/theme-provider'
import { Caption, Title } from '@telegram-apps/telegram-ui'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { paintHeroChrome } from './hero-color'

const TERMS_URL = import.meta.env.VITE_TERMS_URL as string | undefined
const PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL as string | undefined

/**
 * Welcome (Walt pattern, spec 012 round 1). Job: "what is this, and is it for
 * me?" A luminous full-bleed coin scene, our wordmark over one 28 pt title,
 * one white capsule. The create/import choice lives here (no separate chooser
 * screen): "Create new wallet" goes straight to the passcode, "I already have
 * a wallet" to the import. Telegram's header and bottom bar take the hero
 * colours so the screen bleeds to the edges. No entrance animation: the first
 * frame is the final one.
 */
export function OnboardingPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const { theme } = useTheme()
  const updateAppSettings = useAppSettingsStore(store => store.updateSettings)
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  // Outside Telegram only connected wallets exist (spec 007): connect is the way in.
  const telegram = isTelegramRuntime()
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)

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

  // Navigate first, inside the transition: once isNewest is false, "/" would
  // redirect to the wallet chooser on its own. startViewTransition runs its
  // callback later, so the flag must flip in there too, or the chooser
  // renders for a frame and becomes the outgoing snapshot.
  const start = (go: () => void) => {
    hapticImpact('light')
    withPageTransition(() => {
      go()
      updateAppSettings({ isNewest: false })
    })
  }

  const link = (url: string | undefined) => url
    ? <Caption level="1" weight="2" Component="button" className="text-ds-on-hero" onClick={() => openExternalLink(url)} />
    : <Caption level="1" weight="2" Component="span" className="text-ds-on-hero" />

  return (
    <div className="flex flex-1 flex-col text-ds-on-hero">
      {/* Full-bleed sky and coins under MainLayout's padding (fixed, behind the content). */}
      <HeroBackdrop glowSize={0} />
      <WelcomeHero className="-z-[4]" />

      <div className="flex-[1.25]" />
      <div className="flex flex-none flex-col items-center gap-4 px-6 text-center">
        <Wordmark size={20} title="Gasless" />
        <Title level="1" weight="1" Component="h1" className="max-w-[19ch] text-balance [text-shadow:0_1px_12px_rgb(0_60_140/0.25)]">
          {t('onboarding.welcome.title3', 'Send USDT in Telegram for about $1')}
        </Title>
      </div>
      <div className="flex-1" />

      {wallet
        ? (
            <StepActions
              tone="white"
              primary={{ label: t('onboarding.welcome.continue', 'Continue'), onClick: () => start(() => navigate(ROUTES.HOME)) }}
            />
          )
        : (
            <StepActions
              tone="white"
              primary={telegram
                ? { label: t('onboarding.choose.create', 'Create new wallet'), loading: isBusy, onClick: () => start(() => void handleCreate()) }
                : { label: t('ownWallet.entry.connectPrimary', { defaultValue: 'Connect your wallet' }), onClick: () => start(connect) }}
              secondary={telegram && isFlagOn('ownWallet')
                ? { label: t('onboarding.choose.connect', 'Connect wallet'), disabled: isBusy, onClick: () => start(connect) }
                : undefined}
              link={telegram
                ? { label: t('onboarding.welcome.haveWallet', 'I already have a wallet'), disabled: isBusy, onClick: () => start(() => void handleImport()) }
                : undefined}
              hint={(
                <Trans
                  i18nKey="onboarding.welcome.terms"
                  defaults="By continuing, you agree to the <terms>Terms of Use</terms> and <privacy>Privacy Policy</privacy>."
                  components={{ terms: link(TERMS_URL), privacy: link(PRIVACY_URL) }}
                />
              )}
            />
          )}
    </div>
  )
}
