import { useSigningProgress, WalletSigningPrompt } from '@/features/wallet-actions'
import { Spinner } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

export function TransactionInProgress() {
  const { t } = useTranslation()
  // A connected wallet has a prompt open: show what to approve instead (spec 015).
  const waitingForWallet = useSigningProgress(s => !!s.request)

  if (waitingForWallet) {
    return (
      <div className="flex flex-1 flex-col justify-center py-6">
        <WalletSigningPrompt />
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center" aria-live="polite">
      <Spinner size="l" />
      <h1 className="text-title3 text-ds-text">{t('transaction.progress.title')}</h1>
      <p className="max-w-80 text-subhead text-ds-text-secondary">{t('transaction.progress.description')}</p>
    </div>
  )
}
