import type { OutcomeKind, OutcomeStatus } from '@/features/wallet-actions'
import { getTronscanLink, TransactionLink } from '@/entities/transaction'
import { getTransactionLink } from '@/entities/transaction/model/utils'
import { NotificationsPromptCard } from '@/features/notifications'
import { getLastOutcome } from '@/features/wallet-actions'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, maybePromptAddToHomeScreen } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { CheckCheck, Copy, History, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from 'wouter'

const STATUSES: OutcomeStatus[] = ['submitted', 'failed', 'unknown']

function parseStatus(txid: string, raw: string | null): OutcomeStatus {
  if (raw && (STATUSES as string[]).includes(raw))
    return raw as OutcomeStatus
  // Legacy links without a status: a txid means submitted.
  return txid === 'no-txid' ? 'failed' : 'submitted'
}

export function TransactionResultPage({ txid }: { txid: string }) {
  const { t } = useTranslation()
  const params = new URLSearchParams(useSearch())

  const hasTxid = txid !== 'no-txid'
  const status = parseStatus(txid, params.get('status'))
  const kind: OutcomeKind = params.get('kind') === 'exchange' ? 'exchange' : 'transfer'
  const token = params.get('token') ?? AVAILABLE_TOKENS.USDT

  const last = getLastOutcome()
  const error = last && last.kind === kind && last.status === status
    && (last.txid ?? 'no-txid') === txid
    ? last.error
    : undefined

  const historyHref = `${ROUTES.TRANSACTIONS}/${token}`
  // Safe to offer: a failed result means nothing was sent.
  const retryHref = kind === 'exchange'
    ? ROUTES.WALLET_EXCHANGE
    : `${ROUTES.WALLET_TRANSFER}/${token}`

  // Haptic result (unknown = warning: it may have been sent), then, after a
  // submitted one only (once per device), the home-screen prompt.
  useEffect(() => {
    hapticNotify(status === 'submitted' ? 'success' : status === 'unknown' ? 'warning' : 'error')
    if (status !== 'submitted')
      return
    const timer = setTimeout(() => {
      void maybePromptAddToHomeScreen()
    }, 1500)
    return () => clearTimeout(timer)
  }, [status])

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center space-y-10 pb-16">
      {status === 'submitted' && (
        <div className="space-y-8 w-full">
          <h2 className="primary-gradient text-3xl font-medium text-center">
            {t('transaction.result.submitted')}
          </h2>
          {hasTxid && (
            <TransactionLink
              tronscanLink={getTronscanLink(txid)}
              transactionLink={getTransactionLink(txid)}
            />
          )}
          <NotificationsPromptCard />
        </div>
      )}

      {status === 'failed' && (
        <div className="space-y-4 w-full">
          <ErrorState
            title={t(`transaction.outcome.failed.${kind}.title`)}
            description={t('transaction.outcome.failed.description')}
            error={error}
            actions={(
              <Link href={retryHref}>
                <Button size="sm" variant="outline">
                  {t('transaction.outcome.failed.retryButton')}
                </Button>
              </Link>
            )}
          />
        </div>
      )}

      {status === 'unknown' && (
        <div className="space-y-4 w-full">
          <OutcomeUnknown
            kind={kind}
            txid={hasTxid ? txid : undefined}
            errorId={error ? `${error.code} ${error.operationId}` : undefined}
          />
          <Link href={historyHref} className="block">
            <Button className="w-full space-x-2">
              <History className="size-4" />
              <span>{t('transaction.outcome.unknown.historyButton')}</span>
            </Button>
          </Link>
        </div>
      )}

      <Link href={ROUTES.HOME} className="block">
        <Button variant="outline" className="absolute bottom-0 left-0 w-full">
          {t('transaction.result.button')}
        </Button>
      </Link>
    </div>
  )
}

/**
 * "May already be sent" state: the request may have reached the network, so
 * the user must check history before retrying (BACKLOG C1, B1).
 */
function OutcomeUnknown({
  kind,
  txid,
  errorId,
}: {
  kind: OutcomeKind
  txid?: string
  errorId?: string
}) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()

  return (
    <div role="status" className="rounded-lg border border-amber-500/60 bg-amber-500/10 p-4 space-y-3">
      <div className="flex items-start gap-2">
        <TriangleAlert className="size-5 shrink-0 text-amber-400 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="font-semibold text-amber-300 break-words">
            {t(`transaction.outcome.unknown.${kind}.title`)}
          </p>
          <p className="text-sm text-foreground/80 break-words">
            {t(`transaction.outcome.unknown.${kind}.description`)}
          </p>
        </div>
      </div>

      {txid && (
        <div className="space-y-1 text-sm">
          <p className="text-muted-foreground">{t('transaction.outcome.unknown.txLabel')}</p>
          <a
            href={getTronscanLink(txid)}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-xs break-all underline"
          >
            {txid}
          </a>
        </div>
      )}

      {errorId && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="select-all font-mono break-all">
            {t('shared.error.id')}
            {': '}
            {errorId}
          </span>
          <button
            type="button"
            aria-label={t('shared.copyToClipbard')}
            className="p-1 rounded hover:bg-foreground/10"
            onClick={() => copy(errorId)}
          >
            {isCopied ? <CheckCheck className="size-4" /> : <Copy className="size-4" />}
          </button>
        </div>
      )}
    </div>
  )
}
