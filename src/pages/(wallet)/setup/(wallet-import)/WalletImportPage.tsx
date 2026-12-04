import { WalletImportForm } from '@/features/wallet-setup'
import { StepHero } from '@/shared/ui/illustration'
import { useTranslation } from 'react-i18next'

/**
 * Import with a recovery phrase (spec 012 round 2). A compact header from the
 * start (no art, a 24 pt title), so the field sits high, stays above the
 * keyboard and never jumps when it gets focus.
 */
export function WalletImportPage() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* Same system as the other steps: a 72 pt sticker and the 28 pt title (the
          art drops out on short viewports, e.g. with the keyboard up). */}
      <StepHero
        art="import"
        artSize={72}
        className="!pt-4"
        title={t('wallet.setup.import.heading')}
        lead={t('onboarding.import.lead', 'Your 12-word recovery phrase brings the same address and funds here.')}
      />

      <WalletImportForm />
    </div>
  )
}
