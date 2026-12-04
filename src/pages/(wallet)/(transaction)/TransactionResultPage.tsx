import type { OnChainStatus } from '@/entities/transaction'
import type { OutcomeKind, OutcomeStatus } from '@/features/wallet-actions'
import type { ReactNode } from 'react'
import { fetchTransactionStatus, getTransactionLink, getTronscanLink } from '@/entities/transaction'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { useSocialSheetStore } from '@/features/social/model/sheet'
import { ShareReceiptButton } from '@/features/social/ui/ShareReceiptButton'
import { getLastOutcome, isWalletErrorCode, WalletErrorState } from '@/features/wallet-actions'
import { getSendSummary, shortAddress } from '@/features/wallet-actions/transfer'
import { walletKindLabel } from '@/features/wallet-connect'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { celebrate } from '@/shared/lib/celebrate'
import { SPRING } from '@/shared/lib/motion'
import { hapticNotify, maybePromptAddToHomeScreen, shareURL, useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { useQuery } from '@tanstack/react-query'
import { Button, Caption, Headline, IconButton, LargeTitle, Placeholder, Section, Snackbar, Spinner, Timeline } from '@telegram-apps/telegram-ui'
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

type ResultState = 'sending' | 'sent' | 'unknown' | 'failed'

/**
 * TGUI Placeholder hero (TGUI-FIRST: result = Placeholder + sticker + Timeline).
 * For a Send the amount is the header and "Sent to Alice · TXYZ…AeBf" leads the
 * description (display only, from getSendSummary). Without a summary
 * (exchange, old link) the status title is the header.
 */
function ResultHero({ state, title, kind, token, description, sticker, live }: {
  state: ResultState
  title: string
  kind: OutcomeKind
  token: string
  description: ReactNode
  sticker: ReactNode
  live?: boolean
}) {
  const { t, i18n } = useTranslation()
  const summary = kind === 'transfer' ? getSendSummary(token) : undefined
  const amount = summary
    ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(Number(summary.amountText))} ${summary.token}`
    : undefined
  const name = summary
    ? (summary.label ? `${summary.label} · ${shortAddress(summary.address)}` : shortAddress(summary.address))
    : undefined
  const statusLine = name
    ? t(`send.result.${state}To`, {
        defaultValue: { sending: 'Sending to {{name}}', sent: 'Sent to {{name}}', unknown: 'To {{name}}', failed: 'To {{name}}' }[state],
        name,
      })
    : undefined
  return (
    <div className="w-full" aria-live={live ? 'polite' : undefined}>
      <Placeholder
        className="!px-0 !py-2 [&_.tgui-placeholder-header]:tabular-nums"
        header={amount ? <LargeTitle Component="span" weight="1" className="tabular">{amount}</LargeTitle> : title}
        description={(
          <span className="flex flex-col items-center gap-2">
            {statusLine && <span className="tabular text-ds-text">{statusLine}</span>}
            <span>{description}</span>
          </span>
        )}
      >
        <span className="flex flex-col items-center gap-3">
          {sticker}
          {amount && (state === 'unknown' || state === 'failed') && (
            <Headline weight="2" className="text-ds-text">{title}</Headline>
          )}
        </span>
      </Placeholder>
      {/* Screen readers get the plain status even when the header is the amount. */}
      {amount && <h1 className="sr-only">{title}</h1>}
    </div>
  )
}

/** Signed -> broadcast -> confirmed, as a TGUI Timeline (Walt result pattern). */
function SendTimeline({ stage }: { stage: 'pending' | 'confirmed' | 'unknown' | 'failed' }) {
  const { t } = useTranslation()
  const active = stage === 'confirmed' ? 2 : stage === 'pending' ? 1 : 0
  return (
    <Section className="w-full overflow-hidden rounded-2xl text-left">
      <Timeline active={active} className="!px-4 !py-3">
        <Timeline.Item header={t('send.timeline.signed', 'Signed with your passcode')} />
        <Timeline.Item header={t('send.timeline.broadcast', 'Sent to the TRON network')}>
          {stage === 'unknown'
            ? t('send.timeline.unknown', 'We could not confirm this step')
            : stage === 'failed'
              ? <span className="text-ds-danger">{t('send.timeline.refused', 'Refused before sending, so nothing went out')}</span>
              : undefined}
        </Timeline.Item>
        <Timeline.Item header={t('send.timeline.confirmed', 'Confirmed on TRON')}>
          {stage === 'pending' ? t('send.timeline.waiting', 'Usually within a minute') : undefined}
        </Timeline.Item>
      </Timeline>
    </Section>
  )
}

/** Error id for support, small and copyable; "Copied" as a TGUI Snackbar. */
function SupportId({ id }: { id?: string }) {
  const { t } = useTranslation()
  const { copy } = useCopyToClipboard()
  const [copied, setCopied] = useState(false)
  if (!id)
    return null
  return (
    <div className="flex items-center justify-center gap-1">
      <Caption className="select-all break-all font-mono text-ds-text-secondary">{`${t('shared.error.id')}: ${id}`}</Caption>
      <IconButton
        mode="plain"
        size="s"
        className="!min-h-11 !min-w-11"
        aria-label={t('shared.copyToClipbard')}
        onClick={() => {
          copy(id)
          setCopied(true)
        }}
      >
        <Copy className="size-4 text-ds-text-secondary" aria-hidden />
      </IconButton>
      {copied && (
        <Snackbar duration={2000} onClose={() => setCopied(false)} before={<CheckCheck className="size-5" aria-hidden />}>
          {t('send.copied', 'Copied')}
        </Snackbar>
      )}
    </div>
  )
}

/** Failed / outcome unknown: the same hero as Sent, in danger or warning tone. */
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
    <div role={tone === 'danger' ? 'alert' : 'status'} className="flex w-full flex-col items-center gap-3 text-center">
      <ResultHero
        state={tone === 'danger' ? 'failed' : 'unknown'}
        title={title}
        kind={kind}
        token={token}
        description={description}
        sticker={(
          <StatusIcon tone={tone}>
            {tone === 'danger'
              ? <X className="size-12" strokeWidth={2.6} />
              : <TriangleAlert className="size-11" strokeWidth={2.2} />}
          </StatusIcon>
        )}
      />
      {detail && <Caption className="max-w-80 break-words text-ds-text-secondary">{detail}</Caption>}
      {kind === 'transfer' && <SendTimeline stage={tone === 'warning' ? 'unknown' : 'failed'} />}
      {txid && <ExplorerLinks txid={txid} />}
      <SupportId id={supportId} />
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
    <div className="flex w-full flex-col items-center gap-3 text-center">
      <ResultHero
        live
        state={confirmed ? 'sent' : 'sending'}
        kind={kind}
        token={token}
        title={confirmed
          ? t(`transaction.outcome.confirmed.${kind}.title`)
          : t(`transaction.outcome.submitted.${kind}.title`)}
        description={confirmed
          ? t(`transaction.outcome.confirmed.${kind}.description`, { token })
          : timedOut
            ? t('transaction.outcome.submitted.slow')
            : t('transaction.outcome.submitted.description')}
        sticker={confirmed
          ? <StatusIcon key="ok" tone="success"><Check className="size-12" strokeWidth={2.6} /></StatusIcon>
          : <StatusIcon key="wait" tone="neutral"><Spinner size="l" /></StatusIcon>}
      />
      {kind === 'transfer' && <SendTimeline stage={confirmed ? 'confirmed' : 'pending'} />}
      <ExplorerLinks txid={txid} />
      {/* Social payments (spec 016): receipt card, only for transfers sent in this session. */}
      {confirmed && kind === 'transfer' && <ShareReceiptButton txid={txid} variant="plain" />}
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

  const activeWallet = useWallet()
  const walletApp = isExternalWallet(activeWallet) ? walletKindLabel(activeWallet) : t('ownWallet.prompt.yourWallet', 'your wallet')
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
  // A social sheet (receipt) drives the bottom buttons while it is open.
  const sheetOpen = useSocialSheetStore(st => st.open)
  const isNativeButton = useMainButton(sheetOpen ? null : primary)
  const showHome = status !== 'submitted' || chainFailed
  const isNativeSecondary = useSecondaryButton(showHome && !sheetOpen
    ? { text: t('transaction.result.button'), onClick: () => navigate(ROUTES.HOME) }
    : null)

  return (
    <div
      className="flex w-full flex-1 flex-col"
      // Fits the visible webview (Telegram's viewport minus MainLayout padding),
      // so the secondary button is never under the bottom bar.
      style={{ minHeight: 'calc(var(--tg-viewport-stable-height, 100svh) - var(--ds-safe-top) - var(--ds-content-safe-top) - var(--ds-safe-bottom) - 36px)', flex: 'none' }}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
        {status === 'submitted' && hasTxid && (
          <>
            <SubmittedResult txid={txid} kind={kind} token={token} status={chain.status} timedOut={chain.timedOut} />
            {/* Offered once the transfer is confirmed, not while the user waits on it. */}
            {/* Send results stay one job (Done); the opt-in lives on Receive. */}
            {kind === 'exchange' && chain.status === 'confirmed' && <NotificationsPromptCard className="w-full" />}
          </>
        )}

        {status === 'submitted' && !hasTxid && (
          <div className="flex flex-col items-center text-center">
            <h1 className="text-title2 text-ds-text">{t('transaction.result.submitted')}</h1>
            <p className="mt-2 max-w-80 text-subhead text-ds-text-secondary">{t('transaction.outcome.submitted.noTxid')}</p>
          </div>
        )}

        {/* A signing error (spec 015): the wallet's own words; nothing was sent. */}
        {status === 'failed' && isWalletErrorCode(error?.code) && error && (
          <WalletErrorState className="w-full" error={error} wallet={walletApp} />
        )}

        {status === 'failed' && !isWalletErrorCode(error?.code) && (
          <ProblemResult
            tone="danger"
            title={t(`transaction.outcome.failed.${kind}.title`)}
            description={kind === 'transfer'
              ? t('send.result.failedDescription', 'No funds were taken from your wallet. Check the amount and fee, then try again.')
              : t('transaction.outcome.failed.description')}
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
        {showHome && !isNativeSecondary && (
          <Button mode="plain" size="l" stretched onClick={() => navigate(ROUTES.HOME)}>
            {t('transaction.result.button')}
          </Button>
        )}
      </div>
    </div>
  )
}
