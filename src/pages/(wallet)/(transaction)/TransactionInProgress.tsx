import { useSigningProgress, WalletSigningPrompt } from '@/features/wallet-actions'
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'
import { SpinnerLoader } from '@/shared/ui/spinner-loader/spinner-loader'

import { CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function TransactionInProgress() {
  const { t } = useTranslation()
  // A connected wallet has a prompt open: show what to approve instead.
  const waitingForWallet = useSigningProgress(s => !!s.request)

  return (
    <div className="relative flex-1 flex flex-col items-center">
      {waitingForWallet
        ? <WalletSigningPrompt />
        : (
            <Alert className="top-5">
              <CircleAlert className="h-4 w-4" />
              <AlertTitle>{t('transaction.progress.title')}</AlertTitle>
              <AlertDescription>
                {t('transaction.progress.description')}
              </AlertDescription>
            </Alert>
          )}

      <div className="grow flex items-center">
        <SpinnerLoader />
      </div>
    </div>
  )
}
