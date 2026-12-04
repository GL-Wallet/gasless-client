import { SeedPhrase, useSeedPhrase } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { Button } from '@/shared/ui/button'
import { ResponsivePageHeader } from '@/shared/ui/responsive-page-header'
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

export function SeedPhrasePage() {
  const [isRevealed, setIsRevealed] = useState(false)
  const { t } = useTranslation()
  const seedPhrase = useSeedPhrase()
  const search = useSearch()

  const handleContinue = () => {
    // Keep ?from=home so the confirmation knows where to return.
    navigate(`${ROUTES.SEED_PHRASE_CONFIRMATION}${search ? `?${search}` : ''}`)
  }

  return (
    <div className="flex-1 flex flex-col justify-between items-center space-y-4">
      <ResponsivePageHeader
        title={t('wallet.setup.seedPhrase.heading')}
        description={t('wallet.setup.seedPhrase.lead')}
      />

      <SeedPhrase seedPhrase={seedPhrase} onReveal={() => setIsRevealed(true)} />

      <div className="w-full flex gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
        <ShieldAlert className="size-5 shrink-0 text-amber-500" />
        <ul className="space-y-1 list-disc pl-4">
          <li>{t('wallet.setup.seedPhrase.warning.paper')}</li>
          <li>{t('wallet.setup.seedPhrase.warning.noShare')}</li>
          <li>{t('wallet.setup.seedPhrase.warning.noRecovery')}</li>
        </ul>
      </div>

      <Button
        className="w-full"
        onClick={handleContinue}
        disabled={!isRevealed}
      >
        {t('wallet.setup.seedPhrase.next')}
      </Button>
    </div>
  )
}
