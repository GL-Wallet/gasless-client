import type { AppErrorInfo } from '@/shared/lib/api-error'
import type { ReactNode } from 'react'
import type { SignStep } from './SignSteps'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { ROUTES } from '@/shared/constants/routes'
import { hapticImpact } from '@/shared/lib/telegram'
import { ModalHeader, SHEET_OVERLAY } from '@/shared/ui/modal-header'
import { Button, Modal, Spinner, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { cancelSigning, useSigningProgress } from '../model/signing'
import { ExternalSignNotice, SignHero } from './ExternalSignNotice'
import { SignSteps } from './SignSteps'
import { useWalletErrorCopy, WalletErrorState } from './WalletErrorState'
import { WalletSigningPrompt } from './WalletSigningPrompt'

export interface SigningSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** What the wallet will be asked to sign, in order (payment, then fee). */
  steps: SignStep[]
  /** Starts signing. The caller builds the txs and calls the signer. */
  onSign: () => void
  /** True from the tap until the flow settles (building, prompts, relay POST). */
  signing: boolean
  /** A signing error (code WALLET_*) to show in place; nothing was sent. */
  error?: AppErrorInfo
  /** Clears `error` (Try again goes back to the review). */
  onDismissError?: () => void
  /** The caller drives Telegram's MainButton ("Sign in TronLink"); hide the in-sheet one. */
  nativeButton?: boolean
  /** Optional block above the list, e.g. the amount and recipient. */
  summary?: ReactNode
}

/** Label for the primary action, also for a caller-driven MainButton. */
export function useSignButtonText() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const app = isExternalWallet(wallet) ? walletKindLabel(wallet) : undefined
  return app
    ? t('ownWallet.sign.button', { wallet: app, defaultValue: 'Sign in {{wallet}}' })
    : t('transfer.button.sign')
}

type Phase = 'review' | 'progress' | 'sending' | 'error'

/**
 * Signing with a connected wallet, in one sheet (spec 015):
 * - review: "You will sign 2 transactions", each one explained, the trust line;
 * - progress: "Request 1 of 2", the open request, Open wallet (WalletConnect), Cancel;
 * - sending: both signed, waiting for the relay (the caller then shows the result);
 * - error: refused / changed / timed out..., always "nothing was sent", Try again.
 * The send flow renders it instead of its confirm drawer for a connected wallet.
 */
export function SigningSheet({ open, onOpenChange, steps, onSign, signing, error, onDismissError, nativeButton, summary }: SigningSheetProps) {
  const { t } = useTranslation()
  const wallet = useWallet()
  const app = isExternalWallet(wallet) ? walletKindLabel(wallet) : t('ownWallet.prompt.yourWallet', 'your wallet')
  const request = useSigningProgress(s => s.request)
  const buttonText = useSignButtonText()
  const errorCopy = useWalletErrorCopy()

  // Once a request was open in this attempt, a gap without one means "all
  // signed, sending" rather than "back to review".
  const sawRequest = useRef(false)
  if (request)
    sawRequest.current = true
  useEffect(() => {
    if (!signing)
      sawRequest.current = false
  }, [signing])

  // What the signer actually asked for, by request number: the sending list
  // shows these (a direct send asks for one signature, not payment + fee).
  const asked = useRef<SignStep[]>([])
  if (request)
    asked.current[request.step - 1] = { purpose: request.purpose, amount: request.amount, token: request.token, to: request.to }
  // The list the user reviewed stays fixed from the tap on Sign: a refetch of
  // the fee while the wallet is open must not change what the sheet shows.
  const frozen = useRef<SignStep[]>()
  if (signing && !frozen.current)
    frozen.current = steps
  useEffect(() => {
    if (!signing && !error) {
      frozen.current = undefined
      asked.current = []
    }
  }, [signing, error])
  const shown = frozen.current ?? steps
  const signedList = asked.current.filter(Boolean)

  const phase: Phase = error
    ? 'error'
    : request
      ? 'progress'
      : signing && sawRequest.current ? 'sending' : 'review'

  const handleOpenChange = (next: boolean) => {
    if (next)
      return onOpenChange(true)
    // Swiping the sheet away while a request is open is Cancel. While the
    // relay call runs, the sheet stays: the outcome is about to be known.
    if (phase === 'progress')
      cancelSigning()
    // Building the transactions (before the first prompt) and sending: the
    // sheet stays, so nothing goes on without the user seeing it.
    if (phase === 'sending' || (phase === 'review' && signing))
      return
    if (phase === 'error')
      onDismissError?.()
    onOpenChange(false)
  }

  const title = phase === 'error'
    ? t('ownWallet.sign.notSent', 'Not sent')
    : phase === 'review'
      ? t('ownWallet.sign.reviewTitle', 'Review and sign')
      : phase === 'sending'
        ? t('ownWallet.sign.sendingTitle', 'Sending')
        : t('ownWallet.sign.signing', 'Signing')

  const locked = phase === 'sending' || (phase === 'review' && signing)

  return (
    <Modal
      className="ds-aa !bg-ds-bg"
      overlayComponent={SHEET_OVERLAY}
      open={open}
      onOpenChange={handleOpenChange}
      dismissible={!locked}
      header={<ModalHeader titleOnAndroid close={!locked}>{title}</ModalHeader>}
    >
      <div className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2" data-testid="signing-sheet" data-phase={phase}>
        {phase === 'review' && (
          <>
            {summary}
            <ExternalSignNotice steps={shown} wallet={app} from={wallet?.name} />
            {!nativeButton && (
              <Button
                mode="filled"
                size="l"
                stretched
                loading={signing}
                disabled={signing}
                onClick={() => {
                  hapticImpact('light')
                  onSign()
                }}
              >
                {buttonText}
              </Button>
            )}
            <Button mode="plain" size="l" stretched disabled={signing} onClick={() => handleOpenChange(false)} data-testid="signing-review-cancel">
              {t('ownWallet.prompt.cancel', { defaultValue: 'Cancel' })}
            </Button>
          </>
        )}

        {phase === 'progress' && <WalletSigningPrompt steps={shown} />}

        {phase === 'sending' && (
          <>
            <div className="flex flex-col items-center gap-3 pt-4 text-center" aria-live="polite">
              <Spinner size="l" className="!text-ds-link" />
              <Title level="3" weight="2" Component="p" className="text-ds-text">
                {t('ownWallet.sign.allSigned', { count: (signedList.length || shown.length), defaultValue_one: 'Signed', defaultValue_other: 'All {{count}} signed' })}
              </Title>
              <Subheadline level="1" Component="p" className="max-w-80 text-ds-text-secondary">
                {t('ownWallet.sign.sendingHint', 'Gasless is sending to the network now.')}
              </Subheadline>
            </div>
            {/* Every request ticked: what was signed stays in view while it goes out. */}
            <SignSteps steps={signedList.length ? signedList : shown} current={(signedList.length || shown.length)} />
          </>
        )}

        {phase === 'error' && error && (
          <>
            {/* What was not sent, so the error is about something concrete. */}
            <SignHero steps={shown} muted />
            <WalletErrorState error={error} wallet={app} />
            {errorCopy(error.code, app).action === 'reconnect' && isExternalWallet(wallet)
              ? (
                  <Button
                    mode="filled"
                    size="l"
                    stretched
                    onClick={() => navigate(`${ROUTES.CONNECT_WALLET}?reconnect=${wallet.kind}&address=${wallet.address}`)}
                  >
                    {t('ownWallet.connect.reconnectButton', { wallet: app, defaultValue: 'Reconnect {{wallet}}' })}
                  </Button>
                )
              : (
                  <Button mode="filled" size="l" stretched onClick={() => onDismissError?.()}>
                    {t('shared.error.retry', 'Try again')}
                  </Button>
                )}
            <Button mode="plain" size="l" stretched onClick={() => handleOpenChange(false)}>
              {t('ownWallet.sign.close', 'Close')}
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}
