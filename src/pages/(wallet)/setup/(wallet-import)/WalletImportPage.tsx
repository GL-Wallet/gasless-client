import { WalletImportForm } from '@/features/wallet-setup'
import { StepHero } from '@/shared/ui/illustration'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Import with a recovery phrase (spec 012). While the field has focus the
 * header collapses (no art, a 22 pt title) so the field, the suggestions and
 * the word count stay above the keyboard.
 */
export function WalletImportPage() {
  const { t } = useTranslation()
  const [typing, setTyping] = useState(false)

  return (
    <div className="flex flex-1 flex-col gap-6">
      <StepHero
        art="import"
        compact={typing}
        title={t('wallet.setup.import.heading')}
        lead={typing ? undefined : t('onboarding.import.lead', 'Your 12-word recovery phrase brings the same address and funds here.')}
      />

      <WalletImportForm onFocusChange={setTyping} />
    </div>
  )
}
