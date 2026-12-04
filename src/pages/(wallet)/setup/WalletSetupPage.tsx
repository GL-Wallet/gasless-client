import type { ReactNode } from 'react'
import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { DURATION, EASE_IOS, navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { StepHero } from '@/shared/ui/illustration'
import { Button, Cell, Navigation, Section } from '@telegram-apps/telegram-ui'
import { KeyRound, Link2 } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'

function OptionIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link [&_svg]:size-5">
      {children}
    </span>
  )
}

/**
 * Choose how to start (spec 012). Job: "get a wallet I control". Creating one
 * is the primary path (BottomButton); bringing an existing wallet is grouped
 * under "Already have a wallet?": import the recovery phrase, or connect a
 * wallet app so the keys never enter Gasless (own-wallet flag).
 */
export function WalletSetupPage() {
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  // Outside Telegram only connected wallets exist (spec 007): connect is the way in.
  const telegram = isTelegramRuntime()
  const connectReady = isFlagOn('ownWallet') || !telegram
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)

  const createLabel = telegram
    ? t('onboarding.choose.create', 'Create new wallet')
    : t('ownWallet.entry.connectPrimary', { defaultValue: 'Connect your wallet' })
  const onPrimary = telegram ? () => void handleCreate() : connect
  const isNative = useMainButton({
    text: createLabel,
    onClick: onPrimary,
    loading: isBusy,
  })

  return (
    <m.div
      className="flex flex-1 flex-col"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DURATION.fast, ease: EASE_IOS }}
    >
      {/* Hero and the other ways in sit together in the middle, as one choice. */}
      <div className="flex-1" />
      <StepHero
        art="createOrImport"
        title={t('onboarding.choose.title', 'Your own TRON wallet')}
        lead={t('onboarding.choose.lead', 'Create a new TRON address. Only you hold its keys.')}
      />

      {telegram && (
        <Section
          className="mt-8 [&>section]:!m-0"
          header={<Section.Header className="[&_*]:!normal-case">{t('onboarding.choose.existing', 'Already have a wallet?')}</Section.Header>}
        >
          {[
            <Cell
              key="import"
              Component="button"
              type="button"
              className="w-full text-left"
              disabled={isBusy}
              before={<OptionIcon><KeyRound /></OptionIcon>}
              subtitle={<span className="text-ds-text-secondary">{t('onboarding.choose.importFacts', '12-word recovery phrase')}</span>}
              multiline
              after={<Navigation />}
              onClick={() => void handleImport()}
            >
              {t('onboarding.choose.import', 'Import a wallet')}
            </Cell>,
            <Cell
              key="connect"
              Component="button"
              type="button"
              // Not `disabled`: TGUI fades a disabled cell below readable contrast.
              aria-disabled={!connectReady || undefined}
              className={cn('w-full text-left', !connectReady && 'cursor-default active:!bg-transparent')}
              before={<OptionIcon><Link2 /></OptionIcon>}
              subtitle={<span className="text-ds-text-secondary">{t('onboarding.choose.connectFacts', 'Keep your keys in your own wallet')}</span>}
              multiline
              after={connectReady
                ? <Navigation />
                : <span className="rounded-full bg-ds-fill-strong px-2.5 py-1 text-footnote font-medium text-ds-text-secondary">{t('hub.soon', 'Soon')}</span>}
              onClick={() => connectReady && connect()}
            >
              {t('onboarding.choose.connect', 'Connect wallet')}
            </Cell>,
          ]}
        </Section>
      )}

      <div className="flex-1" />
      {!isNative && (
        <Button mode="filled" size="l" stretched className="!flex-none mt-4" loading={isBusy} onClick={onPrimary}>
          {createLabel}
        </Button>
      )}
    </m.div>
  )
}
