import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { EASE_IOS, navigateForward, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { StepActions } from '@/shared/ui/step-actions'
import { Caption, Text, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { WelcomeHero } from './WelcomeHero'

const TERMS_URL = import.meta.env.VITE_TERMS_URL as string | undefined
const PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL as string | undefined

/**
 * Welcome. Job: "what is this, and is it for me?" On the page colour, in the
 * app's own language: the splash's logo and gold stars glide up from the
 * splash (WelcomeHero) over three glass preview cards, then the title and
 * subtitle, centred between the cards and the actions.
 * The create/import
 * choice lives here (no separate chooser screen): "Create new wallet" goes
 * straight to the passcode, "I already have a wallet" to the import.
 */
export function OnboardingPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const updateAppSettings = useAppSettingsStore(store => store.updateSettings)
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  // Outside Telegram only connected wallets exist (spec 007): connect is the way in.
  const telegram = isTelegramRuntime()
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)

  useEffect(() => {
    track('onboarding_viewed', { step: 'value' })
  }, [])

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
    ? <Caption level="1" weight="2" Component="button" className="text-ds-link underline" onClick={() => openExternalLink(url)} />
    : <Caption level="1" weight="2" Component="span" />

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-none flex-col items-center pt-6">
        <WelcomeHero />
      </div>
      {/* Equal spacers: the copy sits optically centred between the cards and the actions. */}
      <div className="min-h-6 flex-1" />
      <m.div
        className="flex flex-none flex-col items-center gap-2 text-center"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_IOS, delay: 0.9 }}
      >
        <Title level="1" weight="1" Component="h1" className="gl-welcome-title">
          {t('onboarding.welcome.title3', 'Send USDT for about $1')}
        </Title>
        <Text Component="p" className="gl-welcome-sub">
          {t('onboarding.welcome.subtitle', 'Several times cheaper than a regular TRON transfer. Right in Telegram. Your keys, your money.')}
        </Text>
      </m.div>
      <div className="min-h-6 flex-1" />

      {wallet
        ? (
            <StepActions
              wide
              primary={{ label: t('onboarding.welcome.continue', 'Continue'), onClick: () => start(() => navigate(ROUTES.HOME)) }}
            />
          )
        : (
            <StepActions
              wide
              primary={telegram
                ? { label: t('onboarding.choose.create', 'Create new wallet'), loading: isBusy, onClick: () => start(() => void handleCreate()) }
                : { label: t('ownWallet.entry.connectPrimary', { defaultValue: 'Connect your wallet' }), onClick: () => start(connect) }}
              secondary={telegram
                ? { label: t('onboarding.welcome.haveWallet', 'I already have a wallet'), disabled: isBusy, onClick: () => start(() => void handleImport()) }
                : undefined}
              link={telegram && isFlagOn('ownWallet')
                ? { label: t('onboarding.choose.connect', 'Connect wallet'), disabled: isBusy, onClick: () => start(connect) }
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
