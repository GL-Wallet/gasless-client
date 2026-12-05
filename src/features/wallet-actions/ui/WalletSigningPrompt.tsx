import type { SignStep } from './SignSteps'
import { Button, Spinner, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { wcReopenLink } from '@/kernel/signer'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact, openExternalLink } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { cancelSigning, useSigningProgress } from '../model/signing'
import { SignSteps } from './SignSteps'

/** "Request 1 of 2" with a bar per request: done and current are filled. */
function RequestCounter({ step, total }: { step: number, total: number }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center gap-2">
      <Subheadline level="2" weight="2" Component="p" className="text-ds-text-secondary" aria-live="polite">
        {t('ownWallet.prompt.step', { step, total, defaultValue: 'Request {{step}} of {{total}}' })}
      </Subheadline>
      {total > 1 && (
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-1 w-8 rounded-full transition-colors duration-200 motion-reduce:transition-none',
                // Signed requests are green (as "Signed" in the list), the open one is accent.
                i < step - 1 ? 'bg-ds-success' : i === step - 1 ? 'bg-ds-accent' : 'bg-ds-fill-strong',
              )}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * While a connected wallet has a request open (spec 015): which request of
 * how many, what it is, where to look, and Cancel. With `steps` it shows the
 * whole list with progress; without, only the open request. Renders nothing
 * when no request is open (the in-app wallet signs at once).
 */
export function WalletSigningPrompt({ steps, className }: { steps?: SignStep[], className?: string }) {
  const { t } = useTranslation()
  const request = useSigningProgress(s => s.request)
  const kind = useSigningProgress(s => s.kind)
  const wallet = useWallet()

  if (!request)
    return null

  const app = isExternalWallet(wallet) ? walletKindLabel(wallet) : t('ownWallet.prompt.yourWallet', 'your wallet')
  const reopen = kind === 'walletconnect' ? wcReopenLink(wallet?.wcWalletId) : undefined
  const list: SignStep[] = steps?.length === request.total ? steps : [request]
  const current = steps?.length === request.total ? request.step - 1 : 0

  return (
    <div className={cn('flex w-full flex-col gap-5', className)} data-testid="wallet-signing-prompt">
      <div className="flex flex-col items-center gap-3 text-center">
        {/* TGUI Spinner: the wallet app has the request open. */}
        <span aria-hidden className="relative flex size-16 items-center justify-center rounded-full bg-ds-accent-tint text-ds-link">
          <Spinner size="m" className="!text-ds-link" />
        </span>
        <Title level="3" weight="2" Component="h2" className="text-ds-text">
          {t('ownWallet.prompt.titleIn', { wallet: app, defaultValue: 'Confirm in {{wallet}}' })}
        </Title>
        <RequestCounter step={request.step} total={request.total} />
        <Subheadline level="1" Component="p" className="max-w-80 text-ds-text-secondary">
          {kind === 'walletconnect'
            ? isTelegramRuntime()
              ? t('ownWallet.prompt.wcTelegram', { defaultValue: 'Open your wallet app to see the request. After signing, come back to Telegram.' })
              : t('ownWallet.prompt.wc', { defaultValue: 'Open your wallet app to see the request, then come back here.' })
            : t('ownWallet.prompt.check', { defaultValue: 'Check the amount and address in your wallet before you approve.' })}
        </Subheadline>
      </div>

      <SignSteps steps={list} current={current} />

      <div className="flex flex-col gap-2">
        {reopen && (
          <Button
            mode="bezeled"
            size="l"
            stretched
            onClick={() => {
              hapticImpact('light')
              openExternalLink(reopen)
            }}
          >
            {t('ownWallet.prompt.openWalletApp', { wallet: app, defaultValue: 'Open {{wallet}}' })}
          </Button>
        )}
        <Button mode="plain" size="l" stretched onClick={cancelSigning} data-testid="signing-cancel">
          {t('ownWallet.prompt.cancel', { defaultValue: 'Cancel' })}
        </Button>
      </div>
    </div>
  )
}
