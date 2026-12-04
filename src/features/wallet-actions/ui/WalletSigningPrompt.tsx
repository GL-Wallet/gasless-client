import { useWallet } from '@/entities/wallet'
import { wcReopenLink } from '@/kernel/signer'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { openExternalLink } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { truncateString } from '@/shared/utils/truncateString'
import { useTranslation } from 'react-i18next'
import { cancelSigning, useSigningProgress } from '../model/signing'
import { useSignPurposeText } from './ExternalSignNotice'

/**
 * "Confirm in your wallet" while a connected wallet has a prompt open.
 * Renders nothing for the in-app wallet (signing is instant there).
 */
export function WalletSigningPrompt() {
  const { t } = useTranslation()
  const request = useSigningProgress(s => s.request)
  const kind = useSigningProgress(s => s.kind)
  const wallet = useWallet()
  const purposeText = useSignPurposeText()

  if (!request)
    return null

  const { title, hint } = purposeText(request.purpose)
  const reopen = kind === 'walletconnect' ? wcReopenLink(wallet?.wcWalletId) : undefined

  return (
    <div className="w-full rounded-lg border bg-card/40 p-4 space-y-3" data-testid="wallet-signing-prompt">
      <p className="text-xs text-muted-foreground">
        {t('ownWallet.prompt.step', {
          step: request.step,
          total: request.total,
          defaultValue: `Request ${request.step} of ${request.total}`,
        })}
      </p>
      <p className="text-lg font-medium">
        {t('ownWallet.prompt.title', { defaultValue: 'Confirm in your wallet' })}
      </p>
      <p className="text-sm">
        <span className="font-medium">{title}</span>
        {': '}
        {request.amount}
        {' '}
        {request.token}
        {' → '}
        <span className="font-mono text-xs">{truncateString(request.to, 12)}</span>
      </p>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {kind === 'walletconnect' && (
        <p className="text-xs text-muted-foreground">
          {isTelegramRuntime()
            ? t('ownWallet.prompt.wcTelegram', { defaultValue: 'Open your wallet app to see the request. After signing, come back to Telegram.' })
            : t('ownWallet.prompt.wc', { defaultValue: 'Open your wallet app to see the request, then come back here.' })}
        </p>
      )}
      <div className="flex gap-2">
        {reopen && (
          <Button className="flex-1" onClick={() => openExternalLink(reopen)}>
            {t('ownWallet.prompt.openWallet', { defaultValue: 'Open wallet' })}
          </Button>
        )}
        <Button className="flex-1" variant="outline" onClick={cancelSigning}>
          {t('ownWallet.prompt.cancel', { defaultValue: 'Cancel' })}
        </Button>
      </div>
    </div>
  )
}
