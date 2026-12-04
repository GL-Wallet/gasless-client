import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { StepHero } from '@/shared/ui/illustration'
import { StepActions } from '@/shared/ui/step-actions'
import { useTranslation } from 'react-i18next'

/**
 * Set up a wallet (spec 012 round 1). Reached when there is no wallet after
 * the welcome (e.g. the app was closed mid-setup, or the wallet was removed).
 * Same shape as the welcome's choice: one capsule to create, a text button to
 * bring an existing wallet. "Connect wallet" shows only once it ships.
 * Outside Telegram only connected wallets exist (spec 007): connect is the only way in.
 */
export function WalletSetupPage() {
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  const { t } = useTranslation()
  const telegram = isTelegramRuntime()
  const connectReady = isFlagOn('ownWallet') || !telegram
  const connect = () => navigateForward(`${ROUTES.CONNECT_WALLET}?entry=setup`)

  return (
    <div className="flex flex-1 flex-col">
      <StepHero
        center
        art="createOrImport"
        title={t('onboarding.choose.title', 'Your own TRON wallet')}
        lead={t('onboarding.choose.lead', 'Create a new TRON address. Only you hold its keys.')}
      />
      {telegram
        ? (
            <StepActions
              primary={{ label: t('onboarding.choose.create', 'Create new wallet'), loading: isBusy, onClick: () => withPageTransition(() => void handleCreate()) }}
              secondary={connectReady
                ? { label: t('onboarding.choose.connect', 'Connect wallet'), disabled: isBusy, onClick: connect }
                : undefined}
              link={{ label: t('onboarding.welcome.haveWallet', 'I already have a wallet'), disabled: isBusy, onClick: () => withPageTransition(() => void handleImport()) }}
            />
          )
        : <StepActions primary={{ label: t('ownWallet.entry.connectPrimary', { defaultValue: 'Connect your wallet' }), onClick: connect }} />}
    </div>
  )
}
