import type { OnChainStatus } from '@/entities/transaction'
import type { OutcomeKind, OutcomeStatus } from '@/features/wallet-actions'
import type { ReactNode } from 'react'
import { fetchTransactionStatus, getTransactionLink, getTronscanLink } from '@/entities/transaction'
import { NotificationsPromptCard } from '@/features/notifications'
import { getLastOutcome } from '@/features/wallet-actions'
import { getSendSummary, shortAddress } from '@/features/wallet-actions/transfer'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { celebrate } from '@/shared/lib/celebrate'
import { SPRING } from '@/shared/lib/motion'
import { hapticNotify, maybePromptAddToHomeScreen, shareURL, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { useQuery } from '@tanstack/react-query'
import { Button, Spinner } from '@telegram-apps/telegram-ui'
import { Check, CheckCheck, Copy, ExternalLink, Share, TriangleAlert, X } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

const STATUSES: OutcomeStatus[] = ['submitted', 'failed', 'unknown']

/** Stop polling after this long; the screen then says it is taking longer than usual. */
const POLL_FOR_MS = 3 * 60_000
const POLL_EVERY_MS = 3_000

function parseStatus(txid: string, raw: string | null): OutcomeStatus {
  if (raw && (STATUSES as string[]).includes(raw))
    return raw as OutcomeStatus
  // Legacy links without a status: a txid means submitted.
  return txid === 'no-txid' ? 'failed' : 'submitted'
}

/** Celebrate a transaction once, also across reloads of the result page. */
function celebrateOnce(txid: string) {
  const key = `celebrated:${txid}`
  try {
    if (sessionStorage.getItem(key))
      return
    sessionStorage.setItem(key, '1')
  }
  catch {
    // No storage: celebrating twice after a reload is harmless.
  }
  void celebrate()
}

/**
 * Polls the full node until the submitted transaction is in a block (confirmed
 * or failed on chain). Gives up after POLL_FOR_MS: `timedOut` then.
 */
function useOnChainStatus(txid: string | undefined) {
  const [startedAt] = useState(() => Date.now())
  const [timedOut, setTimedOut] = useState(false)
  const query = useQuery({
    queryKey: ['tx-status', txid],
    queryFn: () => fetchTransactionStatus(txid!),
    enabled: !!txid,
    retry: 2,
    refetchInterval: (q) => {
      if (q.state.data && q.state.data !== 'pending')
        return false
      return Date.now() - startedAt < POLL_FOR_MS ? POLL_EVERY_MS : false
    },
  })
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), POLL_FOR_MS)
    return () => clearTimeout(timer)
  }, [])
  const status: OnChainStatus = query.data ?? 'pending'
  return { status, timedOut: timedOut && status === 'pending' }
}

const ICON_TONES = {
  neutral: 'bg-ds-fill-strong text-ds-text-secondary',
  success: 'bg-ds-success-bg text-ds-success',
  danger: 'bg-ds-danger-bg text-ds-danger',
  warning: 'bg-ds-warning-bg text-ds-warning',
} as const

function StatusIcon({ tone, children }: { tone: keyof typeof ICON_TONES, children: ReactNode }) {
  return (
    <m.span
      initial={tone === 'neutral' ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={SPRING.pop}
      aria-hidden
      className={cn(
        'flex size-24 items-center justify-center rounded-full',
        ICON_TONES[tone],
      )}
    >
      {children}
    </m.span>
  )
}

function ExplorerLinks({ txid }: { txid: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex justify-center gap-2">
      <Button
        Component="a"
        href={getTronscanLink(txid)}
        target="_blank"
        rel="noreferrer"
        mode="plain"
        size="m"
        className="min-h-11"
        before={<ExternalLink className="size-4" aria-hidden />}
      >
        {t('transaction.viewInExplorer', 'View in explorer')}
      </Button>
      <Button
        mode="plain"
        size="m"
        className="min-h-11"
        before={<Share className="size-4" aria-hidden />}
        onClick={() => shareURL(getTransactionLink(txid))}
      >
        {t('transaction.link', 'Share')}
      </Button>
    </div>
  )
}

/** "25.5 USDT" and "to Alice · TXYZ…AeBf" for the Send that led here (display only). */
function SendSummaryLine({ token }: { token: string }) {
  const { t, i18n } = useTranslation()
  const summary = getSendSummary(token)
  if (!summary)
    return null
  const amount = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(Number(summary.amountText))
  const to = summary.label
    ? `${summary.label} · ${shortAddress(summary.address)}`
    : shortAddress(summary.address)
  return (
    <div className="mt-3 flex flex-col items-center">
      <p className="tabular text-headline text-ds-text">{`${amount} ${summary.token}`}</p>
      <p className="tabular text-subhead text-ds-text-secondary">
        {t('send.identity.to', { defaultValue: 'to {{address}}', address: to })}
      </p>
    </div>
  )
}

/** Error id for support, small and copyable (replaces the boxed ErrorState on the hero layout). */
function SupportId({ id }: { id?: string }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  if (!id)
    return null
  return (
    <div className="flex items-center justify-center gap-1 text-footnote text-ds-text-secondary">
      <span className="select-all break-all font-mono">{`${t('shared.error.id')}: ${id}`}</span>
      <button
        type="button"
        aria-label={t('shared.copyToClipbard')}
        className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-ds-fill"
        onClick={() => copy(id)}
      >
        {isCopied ? <CheckCheck className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      </button>
    </div>
  )
}

/** Failed / outcome unknown: the same hero layout as Sent, in danger or warning tone. */
function ProblemResult({ tone, title, description, detail, token, kind, txid, supportId }: {
  tone: 'danger' | 'warning'
  title: string
  description: string
  /** The server's own message, small, for support. */
  detail?: string
  token: string
  kind: OutcomeKind
  txid?: string
  supportId?: string
}) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className="flex w-full flex-col items-center text-center">
      <StatusIcon tone={tone}>
        {tone === 'danger'
          ? <X className="size-12" strokeWidth={2.6} />
          : <TriangleAlert className="size-11" strokeWidth={2.2} />}
      </StatusIcon>
      <h1 className="mt-6 text-title2 text-ds-text">{title}</h1>
      {kind === 'transfer' && <SendSummaryLine token={token} />}
      <p className="mt-3 max-w-80 text-subhead text-ds-text-secondary">{description}</p>
      {detail && <p className="mt-2 max-w-80 break-words text-footnote text-ds-text-secondary">{detail}</p>}
      {txid && (
        <div className="mt-4">
          <ExplorerLinks txid={txid} />
        </div>
      )}
      <div className="mt-2">
        <SupportId id={supportId} />
      </div>
    </div>
  )
}

/** Submitted: neutral "Sending…" while polling; celebrate only once it is confirmed on chain. */
function SubmittedResult({ txid, kind, token, status, timedOut }: { txid: string, kind: OutcomeKind, token: string, status: OnChainStatus, timedOut: boolean }) {
  const { t } = useTranslation()
  const prev = useRef<OnChainStatus>('pending')

  useEffect(() => {
    if (prev.current === status)
      return
    prev.current = status
    if (status === 'confirmed')
      celebrateOnce(txid)
    else if (status === 'failed')
      hapticNotify('error')
  }, [status, txid])

  if (status === 'failed') {
    return (
      <ErrorState
        className="w-full"
        title={t(`transaction.outcome.chainFailed.${kind}.title`)}
        description={t('transaction.outcome.chainFailed.description', { token })}
        errorId={txid}
      />
    )
  }

  const confirmed = status === 'confirmed'
  return (
    <div className="flex w-full flex-col items-center text-center">
      {confirmed
        ? <StatusIcon key="ok" tone="success"><Check className="size-12" strokeWidth={2.6} /></StatusIcon>
        : <StatusIcon key="wait" tone="neutral"><Spinner size="l" /></StatusIcon>}
      <h1 className="mt-6 text-title2 text-ds-text" aria-live="polite">
        {confirmed
          ? t(`transaction.outcome.confirmed.${kind}.title`)
          : t(`transaction.outcome.submitted.${kind}.title`)}
      </h1>
      {kind === 'transfer' && <SendSummaryLine token={token} />}
      <p className="mt-3 max-w-80 text-subhead text-ds-text-secondary">
        {confirmed
          ? t(`transaction.outcome.confirmed.${kind}.description`, { token })
          : timedOut
            ? t('transaction.outcome.submitted.slow')
            : t('transaction.outcome.submitted.description')}
      </p>
      <div className="mt-4">
        <ExplorerLinks txid={txid} />
      </div>
    </div>
  )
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

  // Submitted: follow the transaction on chain (confirmed / failed / still pending).
  const chain = useOnChainStatus(status === 'submitted' && hasTxid ? txid : undefined)
  const chainFailed = status === 'submitted' && chain.status === 'failed'

  const historyHref = `${ROUTES.TRANSACTIONS}/${token}`
  // Safe to offer: a failed result (or a transaction the chain rejected) means nothing was sent.
  const retryHref = kind === 'exchange'
    ? ROUTES.WALLET_EXCHANGE
    : `${ROUTES.WALLET_TRANSFER}/${token}`

  // Haptic for failed/unknown at once (unknown = warning: it may have been sent).
  // Submitted waits for the chain (SubmittedResult). After a submitted one only
  // (once per device), the home-screen prompt.
  useEffect(() => {
    if (status !== 'submitted') {
      hapticNotify(status === 'unknown' ? 'warning' : 'error')
      return
    }
    const timer = setTimeout(() => {
      void maybePromptAddToHomeScreen()
    }, 1500)
    return () => clearTimeout(timer)
  }, [status])

  // One primary action per outcome, as the native BottomButton.
  const primary = status === 'submitted' && !chainFailed
    ? { text: t('transaction.result.done', 'Done'), onClick: () => navigate(ROUTES.HOME) }
    : status === 'failed' || chainFailed
      ? { text: t('transaction.outcome.failed.retryButton'), onClick: () => navigate(retryHref) }
      : { text: t('transaction.outcome.unknown.historyButton'), onClick: () => navigate(historyHref) }
  const isNativeButton = useMainButton(primary)

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
        {status === 'submitted' && hasTxid && (
          <>
            <SubmittedResult txid={txid} kind={kind} token={token} status={chain.status} timedOut={chain.timedOut} />
            {!chainFailed && <NotificationsPromptCard className="w-full" />}
          </>
        )}

        {status === 'submitted' && !hasTxid && (
          <div className="flex flex-col items-center text-center">
            <h1 className="text-title2 text-ds-text">{t('transaction.result.submitted')}</h1>
            <p className="mt-2 max-w-80 text-subhead text-ds-text-secondary">{t('transaction.outcome.submitted.noTxid')}</p>
          </div>
        )}

        {status === 'failed' && (
          <ProblemResult
            tone="danger"
            title={t(`transaction.outcome.failed.${kind}.title`)}
            description={t('transaction.outcome.failed.description')}
            detail={error?.serverMessage}
            token={token}
            kind={kind}
            supportId={error ? `${error.code} · ${error.operationId}` : undefined}
          />
        )}

        {status === 'unknown' && (
          <ProblemResult
            tone="warning"
            title={t(`transaction.outcome.unknown.${kind}.title`)}
            description={t(`transaction.outcome.unknown.${kind}.description`)}
            token={token}
            kind={kind}
            txid={hasTxid ? txid : undefined}
            detail={error?.serverMessage}
            supportId={error ? `${error.code} · ${error.operationId}` : undefined}
          />
        )}
      </div>

      <div className="flex flex-col gap-2">
        {!isNativeButton && (
          <Button mode="filled" size="l" stretched onClick={primary.onClick}>
            {primary.text}
          </Button>
        )}
        {(status !== 'submitted' || chainFailed) && (
          <Button mode="plain" size="l" stretched onClick={() => navigate(ROUTES.HOME)}>
            {t('transaction.result.button')}
          </Button>
        )}
      </div>
    </div>
  )
}
