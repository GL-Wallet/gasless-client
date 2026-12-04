import type { PaymentRequest } from '../model/api'
import type { PayFlow } from '../model/pay-request-flow'
import { getTronscanLink } from '@/entities/transaction'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { reportOutcome } from '@/features/wallet-actions/model/outcome'
import { useObtainSigner } from '@/features/wallet-actions/model/useSigner'
import { useTrc20Transfer } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import { api } from '@/kernel/api'
import { isSignerError } from '@/kernel/signer'
import { FLAGS } from '@/shared/config/flags'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { AmountDisplay, HeroBlock, InsetSection } from '@/shared/ui/walt'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Button, Cell, Headline, Modal, Placeholder, Section, Subheadline, Switch } from '@telegram-apps/telegram-ui'
import { ArrowLeft, ExternalLink, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { TronWeb } from 'tronweb'
import { navigate } from 'wouter/use-browser-location'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { useIncomingRequestStore } from '../model/incoming-request'
import { findPaidRequest, forgetPaidRequest, isExpired, isPayableAmount, rememberPaidRequest } from '../model/paid-requests'
import { usePayFlowStore } from '../model/pay-request-flow'
import { rememberSentTransfer } from '../model/sent-transfers'
import { useSocialSheetStore } from '../model/sheet'
import { useChainStatus } from '../model/useChainStatus'
import { Amount } from './kit/Amount'
import { PersonAvatar } from './kit/PersonAvatar'
import { ResultSticker } from './kit/ResultSticker'
import { sheetOverlay } from './kit/sheet-overlay'
import { Steps } from './kit/Steps'
import { ReceiptSheet, ShareReceiptButton } from './ShareReceiptButton'
import './social.css'

/** TRX for the bandwidth of the two relay transactions, on top of the relay fee (same as Send). */
const BANDWIDTH_COST = 0.345

function useFormat() {
  const { i18n } = useTranslation()
  return {
    num: (n: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(n),
    usdt: (n: number) => `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(n)} USDT`,
    usd: (n: number) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n),
    trx: (n: number) => `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(n)} TRX`,
    date: (d: Date | string | number, time = false) => new Intl.DateTimeFormat(i18n.language, time
      ? { weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }
      : { month: 'long', day: 'numeric' }).format(new Date(d)),
  }
}

/**
 * The pay sheet (spec 016, Dribbble checkout pattern, TGUI-FIRST): a TGUI
 * Modal on Home that the request banner morphs into. Its content is the same
 * checkout as the /request/:id page, so a deep link and the banner agree.
 */
export function PaySheet() {
  const { t } = useTranslation()
  const sheetId = useIncomingRequestStore(s => s.sheetId)
  const closeSheet = useIncomingRequestStore(s => s.closeSheet)
  const flow = usePayFlowStore(s => (sheetId ? s.flows[sheetId] : undefined))
  const receipt = useIncomingRequestStore(s => s.receipt)
  if (!FLAGS.paymentRequests)
    return null
  return (
    <Modal
      overlayComponent={sheetOverlay}
      className="!bg-ds-bg"
      open={!!sheetId}
      // While the payment is being signed the sheet stays: closing it would hide the outcome.
      onOpenChange={open => !open && flow?.phase !== 'paying' && closeSheet()}
      header={<ModalHeader visible>{receipt ? t('social.receipt.title', 'Receipt') : flow?.phase === 'sent' ? t('social.pay.sheetTitleSent', 'Payment') : t('social.pay.sheetTitle', 'Payment request')}</ModalHeader>}
    >
      {sheetId && <PayRequestCheckout id={sheetId} inSheet onDone={closeSheet} />}
    </Modal>
  )
}

/**
 * Checkout for an incoming payment request: who asks (with "requests can be
 * faked" since nothing is verified), what for, the amount, validity, then a
 * TGUI Section of To, Pay from, Network fee and Total, and the MainButton
 * "Pay X USDT" and the passcode. After sending: "Sending…" until the chain
 * confirms, then the check pops in. Failed and unknown outcomes use the shared
 * result page, so "may already be sent" reads the same everywhere.
 */
export function PayRequestCheckout({ id, inSheet = false, onDone }: { id: string, inSheet?: boolean, onDone?: () => void }) {
  const { t } = useTranslation()
  const fromBanner = useIncomingRequestStore(s => (s.request?.id === id ? s.request : null))
  const flow = usePayFlowStore(s => s.flows[id]) ?? { phase: 'idle' }
  const done = onDone ?? (() => navigate(ROUTES.HOME))

  const query = useQuery({
    queryKey: ['social-request', id],
    queryFn: () => socialApi.getRequest(id),
    initialData: fromBanner ?? undefined,
    retry: 1,
    staleTime: 60_000,
  })

  let content
  if (query.isError) {
    content = (
      <ErrorState
        className="w-full"
        title={t('social.pay.loadFailed', 'Could not open this request')}
        description={t('social.pay.loadFailedHint', 'The link may be wrong or the request was removed. Ask for a new link.')}
        error={getErrorInfo(query.error)}
        actions={<Button mode="bezeled" size="m" onClick={() => query.refetch()}>{t('social.common.retry', 'Try again')}</Button>}
      />
    )
  }
  else if (!query.data) {
    content = <CheckoutSkeleton />
  }
  else if (flow.phase === 'sent') {
    content = <PaidRequest request={query.data} flow={flow} onDone={done} />
  }
  else {
    content = <Checkout request={query.data} flow={flow} onDone={done} />
  }

  return (
    <div className={cn('social-ink flex w-full flex-col', inSheet ? 'px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1' : 'flex-1 pt-2')}>
      {content}
    </div>
  )
}

function CheckoutSkeleton() {
  return (
    <div className="flex w-full flex-col gap-4" aria-busy>
      <Skeleton className="h-[232px] w-full rounded-2xl" />
      <Skeleton className="h-[220px] w-full rounded-2xl" />
    </div>
  )
}

function Checkout({ request, flow, onDone }: { request: PaymentRequest, flow: PayFlow, onDone: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const wallet = useWallet()
  const obtainSigner = useObtainSigner()
  const { transferUsdt } = useTrc20Transfer()
  const setFlow = usePayFlowStore(s => s.set)
  const dismissBanner = useIncomingRequestStore(s => s.dismiss)
  const closeSheet = useIncomingRequestStore(s => s.closeSheet)

  const validAddress = TronWeb.isAddress(request.address)
  const own = request.address === wallet.address
  const validAmount = isPayableAmount(request.amount)
  const expired = isExpired(request)
  const paid = findPaidRequest(request.id)

  const info = useQuery({
    queryKey: ['transfer-info', request.address],
    queryFn: () => api.transferInfo(request.address),
    enabled: validAddress && validAmount && !own && !expired && !paid,
    retry: 1,
    staleTime: 30_000,
  })

  const feeTrx = info.data ? info.data.fee + BANDWIDTH_COST : undefined
  // Display only: the ≈ $ value of the fee (same cache as Home and Send).
  const rate = useQuery({ queryKey: ['exchange-info'], queryFn: api.exchangeInfo, staleTime: 60_000, retry: 1 })
  const trxUsd = rate.data?.rate ? 1 / rate.data.rate : undefined
  const lowUsdt = wallet.balances.USDT < request.amount
  const lowTrx = feeTrx !== undefined && wallet.balances.TRX < feeTrx
  const blocked = expired || own || !validAddress || !validAmount || !!paid
  const canPay = !blocked && !!info.data && !lowUsdt && !lowTrx && flow.phase !== 'paying'

  // Synchronous double-tap guard: a connected wallet's signer resolves without
  // leaving this screen, so two quick taps must not start two payments.
  const payingRef = useRef(false)
  // A signer error before anything was sent: cancel is not a failure, and a
  // connected wallet whose session ended goes to reconnect (as Send does).
  const handleSignerError = (error: unknown) => {
    setFlow(request.id, { phase: 'idle' })
    if (isSignerError(error) && error.code === 'WALLET_CANCELLED') {
      toast(t('ownWallet.cancelled', { defaultValue: 'Cancelled. Nothing was sent.' }))
      return true
    }
    if (isSignerError(error) && error.code === 'WALLET_NOT_CONNECTED' && isExternalWallet(wallet)) {
      toast.error(t('ownWallet.error.reconnect', { defaultValue: 'Reconnect your wallet to continue.' }))
      closeSheet()
      navigate(`${ROUTES.CONNECT_WALLET}?reconnect=${wallet.kind}&address=${wallet.address}`)
      return true
    }
    return false
  }

  const payOnce = async (fee: NonNullable<typeof info.data>) => {
    // In-app wallet: passcode; a connected wallet signs in its own app (spec 007).
    const signer = await obtainSigner().catch((error: unknown) => {
      if (!handleSignerError(error))
        reportOutcome({ kind: 'transfer', status: 'failed', token: AVAILABLE_TOKENS.USDT, error: getErrorInfo(error) })
      return null
    })
    if (!signer)
      return
    setFlow(request.id, { phase: 'paying' })
    // Pay exactly what was on screen: refetch and stop if the request changed or expired meanwhile.
    const fresh = await socialApi.getRequest(request.id).catch(() => null)
    if (!fresh || fresh.amount !== request.amount || fresh.address !== request.address || isExpired(fresh)) {
      setFlow(request.id, { phase: 'idle' })
      hapticNotify('error')
      closeSheet()
      reportOutcome({ kind: 'transfer', status: 'failed', token: AVAILABLE_TOKENS.USDT, error: getErrorInfo(new Error(t('social.pay.changed', 'The request changed or expired. Nothing was sent.'))) })
      return
    }
    const outcome = await transferUsdt({
      recipientAddress: request.address,
      depositAddress: fee.address,
      transferAmount: request.amount,
      transactionFee: fee.fee,
      signer,
      optimization: fee.optimization,
    })
    if (outcome.status === 'success') {
      if (FLAGS.receipts)
        rememberSentTransfer({ txid: outcome.txid, to: request.address, amount: request.amount, token: AVAILABLE_TOKENS.USDT, at: Date.now(), fee: fee.fee + BANDWIDTH_COST })
      rememberPaidRequest(request.id, { txid: outcome.txid, at: Date.now(), status: 'paid' })
      dismissBanner()
      setFlow(request.id, { phase: 'sent', txid: outcome.txid, at: Date.now() })
      return
    }
    if (outcome.status === 'rejected' && handleSignerError(outcome.error))
      return
    if (outcome.status === 'indeterminate') {
      // It may already be sent: never offer the same request again.
      rememberPaidRequest(request.id, { txid: outcome.txid, at: Date.now(), status: 'maybe' })
      dismissBanner()
    }
    setFlow(request.id, { phase: 'idle' })
    closeSheet()
    reportOutcome({
      kind: 'transfer',
      status: outcome.status === 'indeterminate' ? 'unknown' : 'failed',
      token: AVAILABLE_TOKENS.USDT,
      txid: outcome.status === 'indeterminate' ? outcome.txid : undefined,
      error: getErrorInfo(outcome.error),
    })
  }

  const pay = async () => {
    if (!canPay || !info.data || payingRef.current)
      return
    payingRef.current = true
    try {
      await payOnce(info.data)
    }
    finally {
      payingRef.current = false
    }
  }

  const isNative = useMainButton(blocked
    ? { text: t('social.common.close', 'Close'), onClick: onDone }
    : {
        text: t('social.pay.cta', { defaultValue: 'Pay {{amount}}', amount: f.usdt(request.amount) }),
        onClick: () => void pay(),
        enabled: canPay,
        loading: flow.phase === 'paying',
      })

  const feeUsd = feeTrx !== undefined && trxUsd !== undefined ? feeTrx * trxUsd : undefined
  const copyTo = () => {
    void navigator.clipboard?.writeText(request.address).then(() => {
      hapticNotify('success')
      toast.success(t('social.pay.addressCopied', 'Address copied'))
    }, () => {})
  }

  return (
    <div className="flex w-full flex-1 flex-col [&>*]:shrink-0" data-testid="pay-checkout">
      <HeroBlock
        className="!pb-5"
        media={<PersonAvatar address={request.address} name={request.requesterName} size={88} />}
        title={request.requesterName
          ? t('social.pay.requests', { defaultValue: '{{name}} requests', name: request.requesterName })
          : t('social.pay.unknownRequester', 'Payment request')}
        subtitle={request.note ?? t('social.pay.viaGasless', 'Request via Gasless')}
      />
      <div style={{ viewTransitionName: 'pay-request' }} className="walt-card px-4 pb-5 pt-5">
        <AmountDisplay
          size="s"
          value={<span data-testid="pay-amount">{f.num(request.amount)}</span>}
          unit="USDT"
          sub={expired
            ? t('social.pay.expired', 'This request has expired')
            : request.expiresAt
              ? t('social.pay.validUntil', { defaultValue: 'Valid until {{date}}', date: f.date(request.expiresAt) })
              : t('social.pay.created', { defaultValue: 'Requested {{date}}', date: f.date(request.createdAt) })}
        />
      </div>

      {/* Walt info banner: neutral card, a tinted warning tile, 15 pt text (ref-16 "Important to know"). */}
      <div className="walt-card mt-6 flex items-start gap-3 px-4 py-3" role="note">
        <span aria-hidden className="walt-tile walt-tile--orange mt-0.5"><TriangleAlert /></span>
        <div className="min-w-0">
          <Subheadline level="1" weight="2" Component="p" className="!text-ds-text">{t('social.pay.fakeTitle', 'Requests can be faked')}</Subheadline>
          <Subheadline level="1" Component="p" className="!text-ds-text-secondary">{t('social.pay.fakeText', 'Pay only if you know who asked. Payments cannot be reversed.')}</Subheadline>
        </div>
      </div>

      <InsetSection className="mt-6">
        {[
          <Cell
            key="to"
            onClick={copyTo}
            before={<PersonAvatar address={request.address} name={request.requesterName} />}
            subtitle={<span className="text-ds-text-secondary">{t('social.pay.tronNetwork', 'Tron (TRC20)')}</span>}
            after={<span className="tabular text-ds-text" data-testid="pay-to" title={request.address}>{shortAddress(request.address, 6, 6)}</span>}
          >
            <span className="text-ds-text-secondary">{t('social.pay.to', 'To')}</span>
          </Cell>,
          <Cell
            key="from"
            before={<Avatar size={40} src="/icons/usdt.png" alt="" />}
            subhead={<span className="text-ds-text-secondary">{t('social.pay.payFrom', 'Pay from')}</span>}
            subtitle={<span className={cn('tabular', lowUsdt ? 'text-ds-danger' : 'text-ds-text-secondary')}>{t('social.pay.balance', { defaultValue: 'Balance {{amount}}', amount: f.usdt(wallet.balances.USDT) })}</span>}
          >
            {wallet.name}
          </Cell>,
          <Cell
            key="fee"
            after={info.isLoading
              ? <Skeleton className="h-5 w-20" />
              : (
                  <span className={cn('tabular text-right', lowTrx ? 'text-ds-danger' : 'text-ds-text')}>
                    {feeTrx !== undefined ? t('social.pay.feeValue', { defaultValue: 'about {{fee}}', fee: f.trx(feeTrx) }) : '—'}
                    {feeUsd !== undefined && <span className="text-ds-text-secondary">{` ≈ ${f.usd(feeUsd)}`}</span>}
                  </span>
                )}
          >
            <span className="text-ds-text-secondary">{t('social.pay.fee', 'Network fee')}</span>
          </Cell>,
        ]}
      </InsetSection>

      <InsetSection className="mt-6">
        {[
          <Cell
            key="total"
            after={(
              <Headline weight="2" Component="span" className="tabular text-ds-text">
                {feeTrx !== undefined
                  ? t('social.pay.totalValue', { defaultValue: '{{amount}} + about {{fee}}', amount: f.usdt(request.amount), fee: f.trx(feeTrx) })
                  : f.usdt(request.amount)}
              </Headline>
            )}
          >
            <Headline weight="2" Component="span" className="text-ds-text">{t('social.pay.total', 'Total')}</Headline>
          </Cell>,
        ]}
      </InsetSection>

      <div className="mt-4 flex flex-col gap-4 empty:hidden">
        {own && <InlineStatus tone="info">{t('social.pay.own', 'This is your own request. Share it with the person who pays you.')}</InlineStatus>}
        {paid && (
          <InlineStatus
            tone="info"
            action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigate(`${ROUTES.TRANSACTIONS}/USDT`)}>{t('social.pay.history', 'Open history')}</Button>}
            title={paid.status === 'paid' ? t('social.pay.alreadyPaid', 'You already paid this request') : t('social.pay.maybePaid', 'This request may already be paid')}
          >
            {t('social.pay.alreadyPaidText', 'Look in your history before paying again. Ask for a new request if needed.')}
          </InlineStatus>
        )}
        {!validAmount && <InlineStatus tone="danger">{t('social.pay.badAmount', 'This request has an invalid amount. Do not pay it.')}</InlineStatus>}
        {!validAddress && <InlineStatus tone="danger">{t('social.pay.badAddress', 'This request has an invalid address. Do not pay it.')}</InlineStatus>}
        {info.isError && (
          <ErrorState
            title={t('social.pay.feeFailed', 'Could not load the network fee')}
            error={getErrorInfo(info.error)}
            actions={<Button mode="bezeled" size="m" onClick={() => info.refetch()}>{t('social.common.retry', 'Try again')}</Button>}
          />
        )}
        {!blocked && lowUsdt && (
          <InlineStatus
            tone="danger"
            title={t('social.pay.lowUsdt', 'Not enough USDT')}
            action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigateForward(receivePath('home', { token: 'USDT' }))}>{t('social.pay.receive', 'Receive USDT')}</Button>}
          >
            {t('social.pay.lowUsdtText', { defaultValue: 'You need {{amount}}.', amount: f.usdt(request.amount) })}
          </InlineStatus>
        )}
        {!blocked && !lowUsdt && lowTrx && feeTrx !== undefined && (
          <InlineStatus
            tone="danger"
            title={t('social.pay.lowTrx', 'Not enough TRX for the fee')}
            action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)}>{t('social.pay.getTrx', 'Get TRX')}</Button>}
          >
            {t('social.pay.lowTrxText', { defaultValue: 'The fee is about {{fee}}. You have {{have}}.', fee: f.trx(feeTrx), have: f.trx(wallet.balances.TRX) })}
          </InlineStatus>
        )}

      </div>

      {!isNative && (
        <div className="mt-auto pt-4">
          {blocked
            ? <Button mode="plain" size="l" stretched onClick={onDone}>{t('social.common.close', 'Close')}</Button>
            : (
                <Button mode="filled" size="l" stretched disabled={!canPay} loading={flow.phase === 'paying'} onClick={() => void pay()}>
                  {t('social.pay.cta', { defaultValue: 'Pay {{amount}}', amount: f.usdt(request.amount) })}
                </Button>
              )}
        </div>
      )}
    </div>
  )
}

function PaidRequest({ request, flow, onDone }: { request: PaymentRequest, flow: Extract<PayFlow, { phase: 'sent' }>, onDone: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const status = useChainStatus(flow.txid)
  const confirmed = status === 'confirmed'
  const [remind, setRemind] = useState(false)
  const receipt = useIncomingRequestStore(s => s.receipt)
  const setReceipt = useIncomingRequestStore(s => s.setReceipt)
  const setFlow = usePayFlowStore(s => s.set)

  useEffect(() => {
  }, [confirmed])

  const done = () => {
    setFlow(request.id, { phase: 'idle' })
    onDone()
  }
  const sheetOpen = useSocialSheetStore(st => st.open)
  const isNative = useMainButton(sheetOpen || receipt
    ? null
    : status === 'failed'
      ? { text: t('social.pay.history', 'Open history'), onClick: () => navigate(`${ROUTES.TRANSACTIONS}/USDT`) }
      : { text: t('social.common.done', 'Done'), onClick: done })

  if (receipt) {
    return (
      <div className="flex flex-col gap-2">
        <ReceiptSheet txid={flow.txid} embedded toName={request.requesterName} />
        <Button mode="plain" size="m" className="min-h-11 self-center" before={<ArrowLeft className="size-4" aria-hidden />} onClick={() => setReceipt(false)}>
          {t('social.receipt.back', 'Back to the payment')}
        </Button>
      </div>
    )
  }

  if (status === 'failed') {
    return (
      <ErrorState
        className="w-full"
        title={t('transaction.outcome.chainFailed.transfer.title', 'The network rejected the transfer')}
        description={t('social.pay.chainFailed', 'Your USDT stayed in your wallet. You can pay the request again.')}
        errorId={flow.txid}
        actions={(
          <Button
            mode="bezeled"
            size="m"
            onClick={() => {
              // The chain rejected it, so nothing was paid: allow the request again.
              forgetPaidRequest(request.id)
              setFlow(request.id, { phase: 'idle' })
            }}
          >
            {t('social.common.retry', 'Try again')}
          </Button>
        )}
      />
    )
  }

  return (
    <div className="flex w-full flex-1 flex-col gap-4 [&>*]:shrink-0" data-testid="pay-result">
      <Placeholder
        className="!px-2 !pb-2 !pt-4"
        header={(
          <span aria-live="polite">
            {confirmed ? t('social.pay.paid', 'Paid') : t('social.pay.sending', 'Sending…')}
          </span>
        )}
        description={(
          <span className="flex flex-col items-center gap-1">
            <Amount>{`−${f.usdt(request.amount)}`}</Amount>
            <span className="text-ds-text-secondary">
              {confirmed
                ? t('social.pay.paidTo', { defaultValue: 'Sent to {{name}}', name: request.requesterName ?? `${request.address.slice(0, 6)}…${request.address.slice(-6)}` })
                : t('transaction.outcome.submitted.description', 'Waiting for the TRON network to confirm it. You can leave this screen.')}
            </span>
            <span className="text-ds-text-secondary">{f.date(flow.at, true)}</span>
          </span>
        )}
      >
        {/* Sticker slot: the check pops in only once the chain confirms (house rule). */}
        <ResultSticker confirmed={confirmed} />
      </Placeholder>

      <Section>
        <Steps
          steps={[
            t('social.pay.stepSigned', 'Signed with your passcode'),
            t('social.pay.stepSent', 'Sent to the TRON network'),
            confirmed ? t('social.pay.stepConfirmed', 'Confirmed on chain') : t('social.pay.stepConfirming', 'Waiting for confirmation'),
          ]}
          current={2}
          done={confirmed}
        />
      </Section>

      <div className="flex flex-wrap justify-center gap-1">
        <Button
          Component="a"
          href={getTronscanLink(flow.txid)}
          target="_blank"
          rel="noreferrer"
          mode="plain"
          size="m"
          className="min-h-11"
          before={<ExternalLink className="size-4" aria-hidden />}
        >
          {t('transaction.viewInExplorer', 'View in explorer')}
        </Button>
        {confirmed && <ShareReceiptButton txid={flow.txid} variant="plain" onOpen={() => setReceipt(true)} />}
      </div>

      {FLAGS.payReminders && confirmed && (
        <Section footer={<Section.Footer><span className="text-ds-text-secondary">{t('social.pay.remindFooter', 'The bot reminds you; you confirm each payment yourself.')}</span></Section.Footer>}>
          <Cell
            Component="label"
            after={(
              <Switch
                checked={remind}
                onChange={(e) => {
                  hapticSelection()
                  setRemind(e.target.checked)
                }}
              />
            )}
          >
            {t('social.pay.remind', 'Remind me monthly')}
          </Cell>
        </Section>
      )}

      {!isNative && (
        <div className="mt-auto">
          <Button mode="filled" size="l" stretched onClick={done}>{t('social.common.done', 'Done')}</Button>
        </div>
      )}
    </div>
  )
}
