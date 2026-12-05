import type { ReactNode } from 'react'
import type { OnChainStatus } from '@/entities/transaction'
import type { OutcomeKind, OutcomeStatus } from '@/features/wallet-actions'
import type { ResultTone } from '@/shared/ui/result-hero'
import NumberFlow from '@number-flow/react'
import { useQuery } from '@tanstack/react-query'
import { Button, Caption, Cell, Section, Snackbar, Subheadline } from '@telegram-apps/telegram-ui'
import { ArrowDownLeft, ArrowLeftRight, CheckCheck, Copy, ExternalLink, Share } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { fetchTransactionStatus, getTransactionLink, getTronscanLink } from '@/entities/transaction'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { findSentTransfer } from '@/features/social/model/sent-transfers'
import { useSocialSheetStore } from '@/features/social/model/sheet'
import { ReceiptSheet } from '@/features/social/ui/ShareReceiptButton'
import { getLastOutcome, isWalletErrorCode, useRelayResolution, WalletErrorState } from '@/features/wallet-actions'
import { feeSavingUsd, getSendSummary, shortAddress, useFeeRange, usualUsdtFeeTrx } from '@/features/wallet-actions/transfer'
import { walletKindLabel } from '@/features/wallet-connect'
import { api } from '@/kernel/api'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { celebrate } from '@/shared/lib/celebrate'
import { describeError } from '@/shared/lib/error-copy'
import { navigateForward } from '@/shared/lib/motion'
import { canOfferAddToHome, hapticNotify, markAddToHomeOffered, shareURL, useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { ErrorState } from '@/shared/ui/error-state'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { ResultHero, ResultSteps } from '@/shared/ui/result-hero'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { useSendSteps } from './send-steps'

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

/** Two 44 pt tinted buttons in a row (Walt paired action chips), not bare links. */
function ExplorerLinks({ txid, share = true }: { txid: string, share?: boolean }) {
  const { t } = useTranslation()
  return (
    // Walt: tonal pills, secondary fill, 8 pt apart. `size="s"` is 36 pt, so the hit-area
    // floor comes from !min-h-11 (the pill's own height is unchanged for the glyph).
    <div className="flex justify-center gap-2">
      <Button
        Component="a"
        href={getTronscanLink(txid)}
        target="_blank"
        rel="noreferrer"
        mode="gray"
        size="s"
        className="!min-h-11 !rounded-full"
        before={<ExternalLink className="size-4" aria-hidden />}
      >
        {t('transaction.explorerShort', 'Explorer')}
      </Button>
      {share && (
        <Button
          mode="gray"
          size="s"
          className="!min-h-11 !rounded-full"
          before={<Share className="size-4" aria-hidden />}
          onClick={() => shareURL(getTransactionLink(txid))}
        >
          {t('transaction.link', 'Share')}
        </Button>
      )}
    </div>
  )
}

/** Seconds left of a Retry-After, ticking down to undefined. */
function useCountdown(seconds: number | undefined) {
  const [end] = useState(() => (seconds ? Date.now() + seconds * 1000 : 0))
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (!end)
      return
    const id = setInterval(() => {
      const s = Math.ceil((end - Date.now()) / 1000)
      setLeft(s > 0 ? s : undefined)
      if (s <= 0)
        clearInterval(id)
    }, 1000)
    return () => clearInterval(id)
  }, [end])
  return left
}

/**
 * Not enough balance: the two ways out, as rows in a card (Walt method hub):
 * get TRX for the network fee with USDT, or receive more of the token.
 */
function TopUpOptions({ token }: { token: string }) {
  const { t } = useTranslation()
  return (
    <InsetSection header={t('send.result.topUpTitle', 'How to fix it')} className="w-full">
      <NavCell
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon color="purple"><ArrowLeftRight /></SettingsIcon>}
        subtitle={<span className="text-ds-text-secondary">{t('send.result.topUpTrxText', 'The network fee is paid in TRX')}</span>}
        onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)}
      >
        {t('send.result.topUpTrx', 'Get TRX with USDT')}
      </NavCell>
      <NavCell
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon color="green"><ArrowDownLeft /></SettingsIcon>}
        subtitle={<span className="text-ds-text-secondary">{t('send.result.topUpReceiveText', 'From an exchange or another wallet')}</span>}
        onClick={() => navigateForward(ROUTES.RECEIVE)}
      >
        {t('send.result.topUpReceive', { defaultValue: 'Receive {{token}}', token })}
      </NavCell>
    </InsetSection>
  )
}

/**
 * "You saved" (delight pack): under a CONFIRMED USDT send whose fee is known,
 * "Fee 3.2 TRX · usual fee ≈ 6.8 TRX" (the network fee from /fees/range for the
 * same kind of recipient, send-summary.ts) and "You saved ≈ $0.97", the dollars
 * rolling up (NumberFlow) right after the success pop. Hidden when the fee or
 * the TRX price is unknown, when the backend gives no network fee, or when
 * there is nothing saved.
 */
function YouSaved({ token }: { token: string }) {
  const { t, i18n } = useTranslation()
  const summary = getSendSummary(token)
  const { data: info } = useQuery({ queryKey: ['exchange-info'], queryFn: api.exchangeInfo, staleTime: 60_000, retry: 1 })
  const fee = summary?.token === 'USDT' ? summary.fee : undefined
  const { data: range } = useFeeRange()
  const usual = usualUsdtFeeTrx(range, summary?.newRecipient === true)
  const saved = feeSavingUsd(fee, info?.rate ? 1 / info.rate : undefined, usual)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (saved === undefined)
      return
    // After the success check pop (M6) has landed.
    const id = window.setTimeout(() => setShown(saved), 650)
    return () => window.clearTimeout(id)
  }, [saved])
  if (saved === undefined || fee === undefined || usual === undefined)
    return null
  const num = (v: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(v)
  return (
    <div data-testid="you-saved" data-saved={saved} className="flex flex-col items-center gap-0.5 text-center">
      <Caption level="1" className="tabular text-ds-text-secondary">
        {t('send.saved.fees', { defaultValue: 'Fee {{fee}} TRX · usual fee ≈ {{typical}} TRX', fee: num(fee), typical: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(usual) })}
      </Caption>
      <Subheadline level="1" weight="2" className="tabular text-ds-success">
        {t('send.saved.label', 'You saved ≈')}
        {' '}
        <NumberFlow value={shown} locales={i18n.language} format={{ style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
      </Subheadline>
    </div>
  )
}

type ResultState = 'sending' | 'sent' | 'unknown' | 'failed'

const TONE: Record<ResultState, ResultTone> = { sending: 'pending', sent: 'success', unknown: 'warning', failed: 'danger' }

/**
 * The Send summary for the hero (display only, from getSendSummary): the
 * amount, and "Sent to Alice · TXYZ…AeBf". Undefined for exchanges and old links.
 */
function useSendHero(kind: OutcomeKind, token: string, state: ResultState) {
  const { t, i18n } = useTranslation()
  const summary = kind === 'transfer' ? getSendSummary(token) : undefined
  if (!summary)
    return undefined
  const name = summary.label ? `${summary.label} · ${shortAddress(summary.address)}` : shortAddress(summary.address)
  return {
    title: t(`send.result.title.${state}`, { defaultValue: { sending: 'Sending…', sent: 'Sent', unknown: 'May already be sent', failed: 'Not sent' }[state] }),
    amount: `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(Number(summary.amountText))} ${summary.token}`,
    to: t('send.result.to', { defaultValue: 'to {{name}}', name }),
  }
}

/**
 * Support details as one quiet row under the steps: "Reference 7f3a…" with a
 * copy icon ("Copied" as a TGUI Snackbar), never a raw error code. A sentence
 * the flow itself mapped goes under the card; the backend's own English message
 * only ever appears there under the "Support detail" label.
 */
function SupportDetails({ id, message, serverMessage }: { id?: string, message?: string, serverMessage?: string }) {
  const { t } = useTranslation()
  const { copy } = useCopyToClipboard()
  const [copied, setCopied] = useState(false)
  if (!id && !message)
    return null
  return (
    <div className="flex w-full flex-col gap-2 [&>section]:!m-0">
      {id && (
        <Section>
          {/* The reference lives in the Cell's content, not its `after` slot: `after` is a
              176 pt column, and "CODE · <uuid>" needs ~490 px, so it either overflowed the
              page or had to be truncated mid-string (unreadable, and unquotable to support).
              The copy action stays on the right. */}
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            aria-label={`${t('shared.copyToClipbard')}: ${id}`}
            // Plain text, not Subheadline: TGUI's Cell already renders its own h6 title, and an
            // h6 inside it is invalid nesting (React warns, and the harness deducts for it).
            // The id is a reference, so it also needs to fit: `text-footnote` + `break-all`
            // wraps a 44-char "CODE · uuid" instead of overflowing or truncating it.
            subtitle={t('send.result.reference', 'Reference')}
            after={<Copy className="size-4 shrink-0 text-ds-link" aria-hidden />}
            onClick={() => {
              copy(id)
              setCopied(true)
            }}
          >
            <span className="break-all font-mono text-footnote text-ds-text">{id}</span>
          </Cell>
        </Section>
      )}
      {message && <Caption level="1" className="px-4 text-ds-text-secondary">{message}</Caption>}
      {/* The backend's own sentence: labelled and last, never the description
          (every outcome sentence is localised). */}
      {serverMessage && (
        <Caption level="1" className="px-4 text-ds-text-secondary">
          {t('send.result.supportDetail', 'Support detail: {{message}}', { message: serverMessage })}
        </Caption>
      )}
      {copied && (
        <Snackbar duration={2000} onClose={() => setCopied(false)} before={<CheckCheck className="size-5" aria-hidden />}>
          {t('send.copied', 'Copied')}
        </Snackbar>
      )}
    </div>
  )
}

/**
 * Failed / outcome unknown: the same hero as Sent, in danger or warning tone,
 * with one sentence; support details sit in a row under the steps.
 */
/** "CODE · operation id" for support, without empty parts. */
function supportIdOf(error?: { code?: string, operationId?: string }) {
  if (!error)
    return undefined
  return [error.code, error.operationId].filter(Boolean).join(' · ') || undefined
}

function ProblemResult({ tone, title, description, detail, serverMessage, token, kind, txid, supportId, fix, note }: {
  tone: 'danger' | 'warning'
  title: string
  description: string
  /** A sentence the flow mapped from a code, small, under the steps. */
  detail?: string
  /** The backend's own English message, small, under the "Support detail" label. */
  serverMessage?: string
  token: string
  kind: OutcomeKind
  txid?: string
  supportId?: string
  /** A way out under the steps (insufficient balance: get TRX / receive). */
  fix?: ReactNode
  /** One more line under the sentence (e.g. the status poll gave up). */
  note?: string
}) {
  const { t } = useTranslation()
  const state: ResultState = tone === 'danger' ? 'failed' : 'unknown'
  const hero = useSendHero(kind, token, state)
  const steps = useSendSteps(state)
  // The mapped error copy wins (rate limit, new fee, minimum, support id); the
  // short generic line only when the caller has nothing more specific.
  const sentence = hero
    ? description || (state === 'unknown'
      ? t('send.result.unknownShort', 'Check your history before sending again, or you may pay twice.')
      : t('send.result.failedShort', 'No funds were taken from your wallet.'))
    : description
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <ResultHero
        tone={TONE[state]}
        title={hero?.title ?? title}
        amount={hero?.amount}
        detail={hero ? hero.to : description}
      >
        {hero && <Subheadline level="2" className="max-w-80 text-ds-text-secondary">{sentence}</Subheadline>}
        {/* Under the sentence, not instead of it: the window closing is one more
            fact about the same state, never a second verdict. */}
        {note && <Caption level="1" className="max-w-80 text-ds-text-secondary">{note}</Caption>}
      </ResultHero>
      {kind === 'transfer' && <ResultSteps steps={steps} />}
      {fix}
      {txid && <ExplorerLinks txid={txid} />}
      <SupportDetails id={supportId} message={detail} serverMessage={serverMessage} />
    </div>
  )
}

/** Submitted: neutral "Sending…" while polling; celebrate only once it is confirmed on chain. */
function SubmittedResult({ txid, kind, token, status, timedOut }: { txid: string, kind: OutcomeKind, token: string, status: OnChainStatus, timedOut: boolean }) {
  const { t } = useTranslation()
  const prev = useRef<OnChainStatus>('pending')
  const confirmed = status === 'confirmed'
  const state: ResultState = confirmed ? 'sent' : 'sending'
  const hero = useSendHero(kind, token, state)
  const steps = useSendSteps(confirmed ? 'confirmed' : 'pending')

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

  const description = confirmed
    ? t(`transaction.outcome.confirmed.${kind}.description`, { token })
    : timedOut
      ? t('transaction.outcome.submitted.slow')
      : t('transaction.outcome.submitted.description')
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <ResultHero
        live
        exchange={kind === 'exchange'}
        tone={TONE[state]}
        title={hero?.title ?? (confirmed ? t(`transaction.outcome.confirmed.${kind}.title`) : t(`transaction.outcome.submitted.${kind}.title`))}
        amount={hero?.amount}
        detail={hero ? hero.to : description}
      >
        {hero && (timedOut || kind !== 'transfer') && <Caption level="1" className="max-w-80 text-ds-text-secondary">{description}</Caption>}
      </ResultHero>
      {confirmed && kind === 'transfer' && <YouSaved token={token} />}
      {kind === 'transfer' && <ResultSteps steps={steps} />}
      {/* While it confirms, say what the user may do now; Done and Share receipt are the bottom pills. */}
      {status === 'pending' && !timedOut && (
        <Caption level="1" className="max-w-80 text-center text-ds-text-secondary">
          {t('send.result.closeHint', 'You can close this. The transfer is already on the network.')}
        </Caption>
      )}
      <ExplorerLinks txid={txid} share={!(confirmed && kind === 'transfer')} />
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

  // Backend code -> user message (spec 009 §4); the English server text only for unknown codes.
  const copy = describeError(error, t)
  // Unknown: the relay status settles it (spec 009 §3) and replaces this page.
  const relayPoll = useRelayResolution(status === 'unknown' && hasTxid ? txid : undefined, kind, token)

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
  // (once per device), "Done" opens the full-screen "Open Gasless in one tap"
  // promo instead of Home (Walt: after the first meaningful action).
  const [offerHome, setOfferHome] = useState(false)
  useEffect(() => {
    if (status !== 'submitted') {
      hapticNotify(status === 'unknown' ? 'warning' : 'error')
      return
    }
    let cancelled = false
    void canOfferAddToHome().then((ok) => {
      if (!cancelled)
        setOfferHome(ok)
    })
    return () => {
      cancelled = true
    }
  }, [status])
  const done = () => {
    if (offerHome && !chainFailed) {
      markAddToHomeOffered()
      navigateForward(ROUTES.ADD_TO_HOME)
      return
    }
    navigate(ROUTES.HOME)
  }

  // 429: "Try again" waits out Retry-After, counting down on the pill.
  const waitFor = useCountdown(status === 'failed' && copy?.action === 'wait' ? error?.retryAfterSeconds : undefined)
  // One primary action per outcome, as the native BottomButton.
  const primary = waitFor
    ? { text: t('transaction.result.retryIn', { defaultValue: 'Try again in {{s}} s', s: waitFor }), onClick: () => {}, enabled: false }
    : status === 'submitted' && !chainFailed
      ? { text: t('transaction.result.done', 'Done'), onClick: done }
      : (status === 'failed' && copy?.action !== 'history') || chainFailed
          ? { text: t('transaction.outcome.failed.retryButton'), onClick: () => navigate(retryHref) }
          : { text: t('transaction.outcome.unknown.historyButton'), onClick: () => navigate(historyHref) }
  // A social sheet (receipt) drives the bottom buttons while it is open.
  const sheetOpen = useSocialSheetStore(st => st.open)
  const isNativeButton = useMainButton(sheetOpen ? null : primary)
  const showHome = status !== 'submitted' || chainFailed
  // Confirmed transfer: "Share receipt" (the verified receipt card when receipts are on, else the Tronscan link).
  const [receiptOpen, setReceiptOpen] = useState(false)
  const setSocialSheet = useSocialSheetStore(st => st.setOpen)
  const confirmedTransfer = status === 'submitted' && hasTxid && kind === 'transfer' && chain.status === 'confirmed'
  const sent = confirmedTransfer ? findSentTransfer(txid) : undefined
  const shareReceipt = () => {
    if (SHIPPED.receipts && sent) {
      setReceiptOpen(true)
      setSocialSheet(true)
      return
    }
    const summary = getSendSummary(token)
    shareURL(getTronscanLink(txid), summary
      ? t('social.receipt.fallbackText', { defaultValue: 'Sent {{amount}} {{token}} to {{to}} with Gasless', amount: summary.amountText, token: summary.token, to: shortAddress(summary.address) })
      : undefined)
  }
  const isNativeSecondary = useSecondaryButton(sheetOpen
    ? null
    : showHome
      ? { text: t('transaction.result.button'), onClick: () => navigate(ROUTES.HOME) }
      : confirmedTransfer
        ? { text: t('social.receipt.share', 'Share receipt'), onClick: shareReceipt }
        : null)

  return (
    <div
      className="flex w-full flex-1 flex-col"
      // Fits the visible webview (Telegram's viewport minus MainLayout padding),
      // so the secondary button is never under the bottom bar.
      style={{ minHeight: 'calc(var(--tg-viewport-stable-height, 100svh) - var(--ds-safe-top) - var(--ds-content-safe-top) - var(--ds-safe-bottom) - 36px)', flex: 'none' }}
    >
      {/* Top-anchored, not centred: the hero sits at the same y in every state (the 120 pt sticker centred at about 30% of the height). */}
      <div className="flex flex-1 flex-col items-center gap-6 pb-6 pt-[56px]">
        {status === 'submitted' && hasTxid && (
          <>
            <SubmittedResult txid={txid} kind={kind} token={token} status={chain.status} timedOut={chain.timedOut} />
            {/* Offered once the transfer is confirmed, not while the user waits on it. */}
            {/* Send results stay one job (Done); the opt-in lives on Receive. */}
            {kind === 'exchange' && chain.status === 'confirmed' && <NotificationsPromptCard className="w-full" />}
          </>
        )}

        {status === 'submitted' && !hasTxid && (
          <ResultHero tone="pending" title={t('transaction.result.submitted')} detail={t('transaction.outcome.submitted.noTxid')} />
        )}

        {/* A signing error (spec 015): the wallet's own words; nothing was sent. */}
        {status === 'failed' && isWalletErrorCode(error?.code) && error && (
          <WalletErrorState className="w-full" error={error} wallet={walletApp} />
        )}

        {status === 'failed' && !isWalletErrorCode(error?.code) && (
          <ProblemResult
            // "Already being processed" (IN_PROGRESS, BATCH_CONFIRMING...): it may go
            // through, so it reads as unknown, never as "Not sent, try again".
            tone={copy?.action === 'history' ? 'warning' : 'danger'}
            title={copy?.action === 'history' ? t(`transaction.outcome.unknown.${kind}.title`) : t(`transaction.outcome.failed.${kind}.title`)}
            description={copy?.message ?? (kind === 'transfer'
              ? t('send.result.failedDescription', 'No funds were taken from your wallet. Check the amount and fee, then try again.')
              : t('transaction.outcome.failed.description'))}
            serverMessage={copy?.known ? undefined : error?.serverMessage}
            token={token}
            kind={kind}
            supportId={supportIdOf(error)}
            fix={error?.code === 'INSUFFICIENT_BALANCE' ? <TopUpOptions token={token} /> : undefined}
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
            detail={copy?.known ? copy.message : undefined}
            serverMessage={copy?.known ? undefined : error?.serverMessage}
            supportId={supportIdOf(error)}
            // The poll stopped two minutes ago without a final state: same copy,
            // one line saying it is taking longer, still no retry.
            note={relayPoll.gaveUp ? t('transaction.outcome.submitted.slow') : undefined}
          />
        )}
      </div>

      <div className="flex flex-col gap-2 pb-4">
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
      {sent && (
        <FloatingSheet
          className="!bg-ds-bg"
          open={receiptOpen}
          onOpenChange={(o) => {
            setReceiptOpen(o)
            setSocialSheet(o)
          }}
          title={t('social.receipt.title', 'Receipt')}
        >
          {receiptOpen && <ReceiptSheet txid={txid} />}
        </FloatingSheet>
      )}
    </div>
  )
}
