import { useSigningProgress, WalletSigningPrompt } from '@/features/wallet-actions'
import { shortAddress, useSendDraft } from '@/features/wallet-actions/transfer'
import { ResultHero, ResultSteps } from '@/shared/ui/result-hero'
import { Caption } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { useSendSteps } from './send-steps'

/**
 * Between the passcode and the relay's answer. It is the result page's
 * "Sending…" state with the same geometry (Walt never leaves the screen blank
 * while it works), so the hand-over to the result page does not move a pixel.
 * A Send reads what is being sent from the draft, which the flow keeps on this
 * route; an exchange has no draft and shows the plain title.
 */
export function TransactionInProgress() {
  const { t, i18n } = useTranslation()
  // A connected wallet has a prompt open: show what to approve instead (spec 015).
  const waitingForWallet = useSigningProgress(s => !!s.request)
  const draft = useSendDraft()
  const steps = useSendSteps('signing')
  const isSend = !!draft.amount && !!draft.input
  const name = draft.label || (draft.username ? `@${draft.username}` : undefined)
  const to = name ? `${name} · ${shortAddress(draft.input)}` : shortAddress(draft.input)

  if (waitingForWallet) {
    return (
      <div className="flex flex-1 flex-col justify-center py-6">
        <WalletSigningPrompt />
      </div>
    )
  }

  return (
    <div className="flex w-full flex-1 flex-col items-center gap-6 pt-[56px]" data-testid="tx-progress">
      <ResultHero
        live
        exchange={!isSend}
        tone="pending"
        title={isSend
          ? t('send.result.title.sending', 'Sending…')
          : t('transaction.outcome.submitted.exchange.title', 'Exchanging…')}
        amount={isSend
          ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(Number(draft.amount))} ${draft.token}`
          : undefined}
        detail={isSend
          ? t('send.result.to', { defaultValue: 'to {{name}}', name: to })
          : t('send.pending.description', 'Waiting for the TRON network. Don’t close the app.')}
      />
      {isSend && <ResultSteps steps={steps} />}
      <div className="flex-1" />
      {isSend && (
        <Caption level="1" className="pb-4 text-center text-ds-text-secondary">
          {t('send.pending.keepOpen', 'Keep the app open for a few seconds.')}
        </Caption>
      )}
    </div>
  )
}
