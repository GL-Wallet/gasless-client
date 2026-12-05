import type { ReactNode } from 'react'
import type { AppErrorInfo } from '@/shared/lib/api-error'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'

/** Signing errors happen before anything is sent (spec 007). */
export function isWalletErrorCode(code: string | undefined): boolean {
  return !!code && code.startsWith('WALLET_')
}

/** What to offer after a signing error. */
export type WalletErrorAction = 'retry' | 'reconnect'

/**
 * User words for a signing error (spec 015): what happened, that nothing was
 * sent, and what to do. `wallet` is the wallet app's name ("TronLink").
 */
export function useWalletErrorCopy() {
  const { t } = useTranslation()
  return (code: string, wallet: string): { title: string, description: string, action: WalletErrorAction } => {
    switch (code) {
      case 'WALLET_REJECTED':
        return {
          title: t('ownWallet.error.rejected.title', { wallet, defaultValue: 'You declined in {{wallet}}' }),
          description: t('ownWallet.error.rejected.description', { defaultValue: 'Nothing was sent. To send, approve both requests in your wallet.' }),
          action: 'retry',
        }
      case 'WALLET_ALTERED_TX':
        return {
          title: t('ownWallet.error.altered.title', { wallet, defaultValue: '{{wallet}} changed the transaction' }),
          description: t('ownWallet.error.altered.description', { defaultValue: 'What your wallet signed is not what Gasless showed you, so Gasless did not send it. Nothing was sent. Try again; if it happens again, contact support.' }),
          action: 'retry',
        }
      case 'WALLET_WRONG_SIGNER':
        return {
          title: t('ownWallet.error.wrongSigner.title', { defaultValue: 'Signed with another account' }),
          description: t('ownWallet.error.wrongSigner.description', { wallet, defaultValue: 'Switch {{wallet}} to the account of this wallet and try again. Nothing was sent.' }),
          action: 'retry',
        }
      case 'WALLET_TIMEOUT':
        return {
          title: t('ownWallet.error.timeout.title', { wallet, defaultValue: '{{wallet}} did not answer' }),
          description: t('ownWallet.error.timeout.description', { wallet, defaultValue: 'No reply for 5 minutes. Nothing was sent. Open {{wallet}} and try again.' }),
          action: 'retry',
        }
      case 'WALLET_TX_EXPIRING':
        return {
          title: t('ownWallet.error.expiring.title', { defaultValue: 'Signing took too long' }),
          description: t('ownWallet.error.expiring.description', { defaultValue: 'The transaction was about to expire, so Gasless did not send it. Nothing was sent. Sign again.' }),
          action: 'retry',
        }
      case 'WALLET_NOT_CONNECTED':
        return {
          title: t('ownWallet.error.notConnected.title', { wallet, defaultValue: '{{wallet}} is not connected' }),
          description: t('ownWallet.error.notConnected.description', { wallet, defaultValue: 'Unlock {{wallet}} or connect it again. Nothing was sent.' }),
          action: 'reconnect',
        }
      default:
        return {
          title: t('ownWallet.error.generic.title', { wallet, defaultValue: '{{wallet}} could not sign' }),
          description: t('ownWallet.error.generic.description', { defaultValue: 'Nothing was sent. Try again.' }),
          action: 'retry',
        }
    }
  }
}

/** ErrorState for a signing error: specific words, the code for support. */
export function WalletErrorState({ error, wallet, actions, className }: {
  error: AppErrorInfo
  wallet: string
  actions?: ReactNode
  className?: string
}) {
  const copy = useWalletErrorCopy()(error.code, wallet)
  return (
    <ErrorState
      // Wrap the error ID at its spaces, never inside the code (360 px).
      className={cn('[&_.select-all]:[word-break:normal] [&_.select-all]:text-ds-text', className)}
      title={copy.title}
      description={copy.description}
      // The wallet's raw message adds nothing for the user; the code stays for support.
      error={{ ...error, serverMessage: undefined }}
      actions={actions}
    />
  )
}
