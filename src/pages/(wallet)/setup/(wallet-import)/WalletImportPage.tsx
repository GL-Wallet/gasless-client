import { WalletImportForm } from '@/features/wallet-setup'
import { StepHero } from '@/shared/ui/illustration'
import { useTranslation } from 'react-i18next'

/** Import with a recovery phrase (spec 012). */
export function WalletImportPage() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-1 flex-col gap-5">
      <StepHero
        art="import"
        compact
        className="!pt-2"
        title={t('wallet.setup.import.heading')}
        lead={t('onboarding.import.lead', 'Your 12-word recovery phrase brings the same address and funds here.')}
      />

      <WalletImportForm />
    </div>
  )
}
