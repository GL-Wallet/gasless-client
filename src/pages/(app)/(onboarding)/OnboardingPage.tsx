import { Caption, Text, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { RestoreArchivedSheet, useArchivedWallets, useWalletSetupActions } from '@/features/wallet-setup'
import { PREVIEW } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { markWelcomeLeft } from '@/shared/lib/first-run'
import { EASE_IOS, navigateForward, ONBOARDING, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { StepActions } from '@/shared/ui/step-actions'
import { useSplashHandedOver } from './after-boot-splash'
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
  const play = useSplashHandedOver()
  const updateAppSettings = useAppSettingsStore(store => store.updateSettings)
  // Back on the passcode screen returns to this welcome (start() turned it off).
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions({
    onCancel: () => updateAppSettings({ isNewest: true }),
  })
  // Outside Telegram only connected wallets exist (spec 007): connect is the way in.
  const telegram = isTelegramRuntime()
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)
  // After a sign-out: wallets whose encrypted phrases were kept (archive).
  const archived = useArchivedWallets()
  const [restoreOpen, setRestoreOpen] = useState(false)

  useEffect(() => {
    track('onboarding_viewed', { step: 'value' })
  }, [])

  // Navigate first, inside the transition: once isNewest is false, "/" would
  // redirect to the wallet chooser on its own. startViewTransition runs its
  // callback later, so the flag must flip in there too, or the chooser
  // renders for a frame and becomes the outgoing snapshot.
  const start = (go: () => void) => {
    hapticImpact('light')
    markWelcomeLeft()
    withPageTransition(() => {
      go()
      updateAppSettings({ isNewest: false })
    })
  }

  // 44 pt hit area for an inline legal link: the underline text stays small, the target does
  // not. `-my-3` keeps the sentence's line box from growing.
  // With no URL the term is plain text: an accent-coloured span still read as
  // a link and swallowed the tap (the welcome never renders a dead link).
  const link = (url: string | undefined) => url
    ? <Caption level="1" weight="3" Component="button" className="-my-3 inline-flex min-h-11 items-center text-ds-accent" onClick={() => openExternalLink(url)} />
    : <Caption level="1" weight="3" Component="span" />

  return (
    <div className="flex flex-1 flex-col">
      {/* One block (logo, stack, copy) centred in the space above the actions. */}
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        <WelcomeHero play={play} />
        <div className="mt-7 flex flex-col items-center gap-2 text-center">
          <Rise play={play} i={0}>
            <Title level="1" weight="1" Component="h1" className="gl-welcome-title">
              {t('onboarding.welcome.title3', 'Send USDT for about $1')}
            </Title>
          </Rise>
          <Rise play={play} i={1}>
            <Text Component="p" className="gl-welcome-sub">
              {t('onboarding.welcome.subtitle2', 'Several times cheaper than a regular TRON transfer. Right in Telegram.')}
            </Text>
          </Rise>
          <Rise play={play} i={2}>
            <Caption level="1" Component="span" className="mt-1 flex items-center gap-1.5 text-ds-hint">
              <span aria-hidden>🔐</span>
              {t('onboarding.welcome.trust', 'Your keys stay yours')}
            </Caption>
          </Rise>
        </div>
      </div>

      <m.div
        className="flex flex-none flex-col"
        initial={{ opacity: 0, y: 24 }}
        animate={play ? { opacity: 1, y: 0 } : undefined}
        transition={{ duration: ONBOARDING.action, ease: EASE_IOS, delay: 0.66 }}
      >
        {wallet
          ? (
              <StepActions
                wide
                className="gl-welcome-actions -mb-3"
                primary={{ label: t('onboarding.welcome.continue', 'Continue'), onClick: () => start(() => navigate(ROUTES.HOME)) }}
              />
            )
          : (
              <StepActions
                wide
                className="gl-welcome-actions -mb-3"
                primary={telegram
                  ? { label: t('onboarding.choose.create', 'Create new wallet'), loading: isBusy, onClick: () => start(() => void handleCreate()) }
                  : { label: t('ownWallet.entry.connectPrimary', { defaultValue: 'Connect your wallet' }), onClick: () => start(connect) }}
                secondary={telegram
                  ? { label: t('onboarding.welcome.haveWallet', 'I already have a wallet'), disabled: isBusy, onClick: () => start(() => void handleImport()) }
                  : undefined}
                link={telegram && archived.length
                  ? { label: t('onboarding.restore.title', 'Restore a previous wallet'), disabled: isBusy, onClick: () => setRestoreOpen(true) }
                  : telegram && PREVIEW.ownWallet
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
      </m.div>
      <RestoreArchivedSheet open={restoreOpen} onOpenChange={setRestoreOpen} addresses={archived} />
    </div>
  )
}

/** Title, subtitle, trust row: fade up 40 ms apart after the stack has risen. */
function Rise({ play, i, children }: { play: boolean, i: number, children: React.ReactNode }) {
  return (
    <m.div
      className="flex flex-col items-center"
      initial={{ opacity: 0, y: 10 }}
      animate={play ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: ONBOARDING.copy, ease: EASE_IOS, delay: 0.42 + i * 0.04 }}
    >
      {children}
    </m.div>
  )
}
