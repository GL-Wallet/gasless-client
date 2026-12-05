import type { PaymentRequest } from '../model/api'
import type { PayFlow } from '../model/pay-request-flow'
import type { PricedRequest } from '../model/usePayRequest'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Button, Caption, Cell, Headline, Placeholder, Section, Subheadline, Switch } from '@telegram-apps/telegram-ui'
import { ArrowLeft, ExternalLink, TriangleAlert } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { getTronscanLink } from '@/entities/transaction'
import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { SigningSheet } from '@/features/wallet-actions'
import { reportOutcome } from '@/features/wallet-actions/model/outcome'
import { useObtainSigner } from '@/features/wallet-actions/model/useSigner'
import { quoteRefreshInterval } from '@/features/wallet-actions/transfer/model/quote'
import { useTrc20Transfer } from '@/features/wallet-actions/transfer/model/useUsdtTransfer'
import { walletKindLabel } from '@/features/wallet-connect'
import { api } from '@/kernel/api'
import { SHIPPED } from '@/shared/config/features'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection, useMainButton } from '@/shared/lib/telegram'
import { isTronAddress } from '@/shared/lib/tron-address'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { AmountDisplay, InsetSection } from '@/shared/ui/walt'
import { amountNumberToUnits, amountTextToUnits, numberToUnits, unitsToApiAmount, USDT_UNIT } from '../model/amount'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { useIncomingRequestStore } from '../model/incoming-request'
import { findPaidRequest, forgetPaidRequest, isExpired, isPayableAmount, rememberPaidRequest } from '../model/paid-requests'
import { usePayFlowStore } from '../model/pay-request-flow'
import { rememberSentTransfer } from '../model/sent-transfers'
import { useSocialSheetStore } from '../model/sheet'
import { useChainStatus } from '../model/useChainStatus'
import { isPaying, payRequest, payRequestSteps, usePayRequestSheet } from '../model/usePayRequest'
import { Amount } from './kit/Amount'
import { AmountPad } from './kit/AmountPad'
import { ResultSticker } from './kit/ResultSticker'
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
  const choose = usePayFlowStore(s => s.choose)
  const receipt = useIncomingRequestStore(s => s.receipt)
  if (!SHIPPED.paymentRequests)
    return null
  return (
    <FloatingSheet
      className="!bg-ds-bg"
      open={!!sheetId}
      // While the payment is being signed the sheet stays: closing it would hide the outcome.
      onOpenChange={(open) => {
        if (open || flow?.phase === 'paying')
          return
        // Closed without paying: an open request asks for the amount again next time.
        if (sheetId)
          choose(sheetId, null)
        closeSheet()
      }}
      title={receipt ? t('social.receipt.title', 'Receipt') : flow?.phase === 'sent' ? t('social.pay.sheetTitleSent', 'Payment') : t('social.pay.sheetTitle', 'Payment request')}
    >
      {sheetId && <PayRequestCheckout id={sheetId} inSheet onDone={closeSheet} />}
    </FloatingSheet>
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
  const chosen = usePayFlowStore(s => s.chosen[id] as number | undefined)
  const choose = usePayFlowStore(s => s.choose)
  // Leaving the checkout forgets an open request's typed amount (reopening asks again).
  const done = () => {
    if (flow.phase !== 'paying')
      choose(id, null)
    if (onDone)
      onDone()
    else
      navigate(ROUTES.HOME)
  }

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
      <div className="w-full" data-testid="pay-not-found">
        <ErrorState
          className="w-full"
          title={t('social.pay.loadFailed', 'Could not open this request')}
          description={t('social.pay.loadFailedHint', 'The link may be wrong or the request was removed. Ask for a new link.')}
          error={getErrorInfo(query.error)}
          actions={<Button mode="bezeled" size="m" onClick={() => query.refetch()}>{t('social.common.retry', 'Try again')}</Button>}
        />
      </div>
    )
  }
  else if (!query.data) {
    content = <CheckoutSkeleton />
  }
  else if (flow.phase === 'sent') {
    content = <PaidRequest request={{ ...query.data, amount: flow.amount ?? query.data.amount ?? 0 }} flow={flow} onDone={done} />
  }
  else if (query.data.address === null) {
    // Expired: the server no longer says who asked or where to pay.
    content = <ExpiredRequest onDone={done} />
  }
  // Already paid (or maybe paid) on this device: straight to the blocked checkout, no keypad first.
  else if (query.data.amount === null && chosen === undefined && !findPaidRequest(id)) {
    // An open request: the payer says how much first, then the usual checkout.
    content = <OpenAmount request={{ ...query.data, address: query.data.address }} onContinue={amount => choose(id, amount)} />
  }
  else {
    const open = query.data.amount === null
    content = (
      <Checkout
        request={{ ...query.data, address: query.data.address, amount: query.data.amount ?? chosen ?? 0 }}
        openAmount={open}
        // The amount can change only before the payment starts.
        onChangeAmount={open && flow.phase !== 'paying' ? () => choose(id, null) : undefined}
        flow={flow}
        onDone={done}
      />
    )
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
      <Skeleton className="h-[232px] w-full rounded-card" />
      <Skeleton className="h-[220px] w-full rounded-card" />
    </div>
  )
}

const OPEN_MAX_UNITS = 1_000_000 * USDT_UNIT
const OPEN_MIN_UNITS = USDT_UNIT / 100 // 0.01 USDT

/** An expired request: nothing to show or pay (the server hides the details). */
function ExpiredRequest({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const isNative = useMainButton({ text: t('social.common.close', 'Close'), onClick: onDone })
  return (
    <div className="flex w-full flex-1 flex-col" data-testid="pay-expired">
      <ErrorState
        className="w-full"
        title={t('social.pay.expired', 'This request has expired')}
        description={t('social.pay.expiredHint', 'Nothing was paid. Ask for a new link if you still want to pay.')}
      />
      {!isNative && (
        <div className="mt-auto pt-4">
          <Button mode="plain" size="l" stretched onClick={onDone}>{t('social.common.close', 'Close')}</Button>
        </div>
      )}
    </div>
  )
}

/**
 * An open request (no amount): who asks and what for, then the payer types the
 * amount on the shared keypad. "Continue" opens the usual checkout with it.
 */
function OpenAmount({ request, onContinue }: { request: PaymentRequest & { address: string }, onContinue: (amount: number) => void }) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const units = amountTextToUnits(value)
  const tooBig = units > OPEN_MAX_UNITS
  // The same floor as a request: at least 0.01 USDT.
  const tooSmall = units > 0 && units < OPEN_MIN_UNITS
  const valid = units >= OPEN_MIN_UNITS && !tooBig
  const expired = isExpired(request)
  return (
    <div className="flex w-full flex-1 flex-col" data-testid="pay-open-amount">
      <div className="flex flex-col items-center gap-2 text-center">
        <IdentityAvatar address={request.address} name={request.requesterName} size={48} />
        <Subheadline level="1" weight="2" Component="h1" className="text-balance !text-ds-text">
          {request.requesterName
            ? t('social.pay.requestsAny', { defaultValue: '{{name}} asks you to send USDT', name: request.requesterName })
            : t('social.pay.unknownRequester', 'Payment request')}
        </Subheadline>
        {request.note && <Subheadline level="1" Component="p" className="text-balance !text-ds-text-secondary">{request.note}</Subheadline>}
      </div>
      <AmountPad
        testId="pay-open-amount-pad"
        label={t('social.pay.openAmountLabel', 'Amount to send')}
        value={value}
        onChange={setValue}
        error={expired
          ? t('social.pay.expired', 'This request has expired')
          : tooBig ? t('social.request.tooBig', 'Up to 1,000,000 USDT per request') : undefined}
        hint={tooSmall
          ? t('social.pay.openAmountMin', 'At least 0.01 USDT')
          : t('social.pay.openAmountHint', 'They did not set an amount. You choose how much.')}
        cta={{
          label: t('social.pay.openAmountContinue', 'Continue'),
          onClick: () => valid && !expired && onContinue(unitsToApiAmount(units)),
          disabled: !valid || expired,
        }}
      />
    </div>
  )
}

function Checkout({ request, flow, onDone, openAmount = false, onChangeAmount }: {
  request: PricedRequest
  flow: PayFlow
  onDone: () => void
  /** The payer typed the amount (the request has none). */
  openAmount?: boolean
  /** Back to the amount keypad (open requests only). */
  onChangeAmount?: () => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const wallet = useWallet()
  const fetchWalletBalances = useWalletStore(store => store.fetchWalletBalances)
  const obtainSigner = useObtainSigner()
  const { transferUsdt } = useTrc20Transfer()
  const dismissBanner = useIncomingRequestStore(s => s.dismiss)
  // Opened from a link, the checkout can be the first screen after the passcode (Home never
  // loaded the balances): fetch them here, so "Not enough USDT" is never judged on stale zeros.
  // Until it settles, no low-balance verdict and no Pay (a stale number could say either).
  const [balancesFresh, setBalancesFresh] = useState(false)
  useEffect(() => {
    let live = true
    setBalancesFresh(false)
    void Promise.resolve(fetchWalletBalances(wallet.address))
      .catch(() => undefined)
      .finally(() => {
        if (live)
          setBalancesFresh(true)
      })
    return () => {
      live = false
    }
  }, [fetchWalletBalances, wallet.address])
  const closeSheet = useIncomingRequestStore(s => s.closeSheet)

  const validAddress = isTronAddress(request.address)
  const own = request.address === wallet.address
  const validAmount = isPayableAmount(request.amount)
  const expired = isExpired(request)
  const paid = findPaidRequest(request.id)

  const info = useQuery({
    queryKey: ['transfer-info', request.address],
    queryFn: ({ signal }) => api.transferInfo(request.address, { signal }),
    enabled: validAddress && validAmount && !own && !expired && !paid,
    retry: 1,
    staleTime: 30_000,
    refetchInterval: q => quoteRefreshInterval(q.state.data),
  })

  const feeTrx = info.data ? info.data.fee + BANDWIDTH_COST : undefined
  // Display only: the ≈ $ value of the fee (same cache as Home and Send).
  const rate = useQuery({ queryKey: ['exchange-info'], queryFn: api.exchangeInfo, staleTime: 60_000, retry: 1 })
  const trxUsd = rate.data?.rate ? 1 / rate.data.rate : undefined
  const lowUsdt = balancesFresh && numberToUnits(wallet.balances.USDT) < (amountNumberToUnits(request.amount) ?? 0)
  const lowTrx = balancesFresh && !!info.data && numberToUnits(wallet.balances.TRX) < numberToUnits(info.data.fee) + numberToUnits(BANDWIDTH_COST)
  const blocked = expired || own || !validAddress || !validAmount || !!paid
  const canPay = !blocked && balancesFresh && !!info.data && !lowUsdt && !lowTrx && flow.phase !== 'paying' && !isPaying(request.id)

  const sheet = usePayRequestSheet()
  const external = isExternalWallet(wallet)

  const pay = async () => {
    if (!canPay || !info.data)
      return
    if (external)
      sheet.setSigning(true)
    const step = await payRequest(request, info.data, {
      external,
      obtainSigner,
      getRequest: socialApi.getRequest,
      transferUsdt,
      getTransferInfo: address => api.transferInfo(address),
      changedMessage: t('social.pay.changed', 'The request changed or expired. Nothing was sent.'),
      openAmount,
    })
    // Another attempt of this request is running: leave its state alone.
    if (step.kind === 'busy')
      return
    sheet.setSigning(false)
    switch (step.kind) {
      case 'authCancelled':
        return
      case 'cancelled':
        toast(t('ownWallet.cancelled', { defaultValue: 'Cancelled. Nothing was sent.' }))
        return
      case 'signError':
        sheet.setError(step.error)
        return
      case 'reconnect':
        if (isExternalWallet(wallet)) {
          toast.error(t('ownWallet.error.reconnect', { defaultValue: 'Reconnect your wallet to continue.' }))
          closeSheet()
          navigate(`${ROUTES.CONNECT_WALLET}?reconnect=${wallet.kind}&address=${wallet.address}`)
        }
        return
      case 'sent':
        sheet.close()
        if (SHIPPED.receipts)
          rememberSentTransfer({ txid: step.txid, to: request.address, amount: request.amount, token: AVAILABLE_TOKENS.USDT, at: Date.now(), fee: info.data.fee + BANDWIDTH_COST })
        rememberPaidRequest(request.id, { txid: step.txid, at: Date.now(), status: 'paid' })
        dismissBanner()
        return
      case 'outcome':
        sheet.close()
        if (step.maybePaid) {
          // It may already be sent: never offer the same request again.
          rememberPaidRequest(request.id, { txid: step.outcome.txid, at: Date.now(), status: 'maybe' })
          dismissBanner()
        }
        else {
          hapticNotify('error')
        }
        closeSheet()
        reportOutcome(step.outcome)
    }
  }

  // A connected wallet reviews and signs in the SigningSheet (spec 015), which has its own buttons.
  const startPay = () => (external ? sheet.openSheet() : void pay())
  const isNative = useMainButton(sheet.open
    ? null
    : blocked
      ? { text: t('social.common.close', 'Close'), onClick: onDone }
      : {
          text: t('social.pay.cta', { defaultValue: 'Pay {{amount}}', amount: f.usdt(request.amount) }),
          onClick: startPay,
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
      {/* One hero card (judge r4): who asks, the amount centred, what for, and until when. */}
      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING.layout}
        style={{ viewTransitionName: 'pay-request' }}
        className="walt-card flex flex-col items-center px-4 pb-5 pt-5 text-center"
      >
        <IdentityAvatar address={request.address} name={request.requesterName} size={72} />
        <Subheadline level="1" weight="2" Component="h1" className="mt-3 text-balance !text-ds-text">
          {request.requesterName
            ? t('social.pay.requests', { defaultValue: '{{name}} requests', name: request.requesterName })
            : t('social.pay.unknownRequester', 'Payment request')}
        </Subheadline>
        <AmountDisplay
          size="r"
          className="mt-1"
          value={<span data-testid="pay-amount">{f.num(request.amount)}</span>}
          unit="USDT"
        />
        {/* USDT tracks the dollar: shown as an approximation, like everywhere else in the app. */}
        <Caption level="1" className="tabular text-ds-text-secondary" data-testid="pay-amount-usd">{`≈ ${f.usd(request.amount)}`}</Caption>
        {onChangeAmount && !sheet.open && !sheet.signing && (
          <Button mode="plain" size="s" className="min-h-11" data-testid="pay-change-amount" onClick={onChangeAmount}>
            {t('social.pay.changeAmount', 'Change amount')}
          </Button>
        )}
        {request.note && <Subheadline level="1" Component="p" className="mt-1 text-balance !text-ds-text">{request.note}</Subheadline>}
        <Subheadline level="2" weight="3" Component="span" className={cn('mt-3 inline-flex h-7 items-center rounded-pill px-3', expired ? 'bg-ds-danger/15 text-ds-danger' : 'bg-ds-fill text-ds-text-secondary')}>
          {expired
            ? t('social.pay.expired', 'This request has expired')
            : request.expiresAt
              ? t('social.pay.validUntil', { defaultValue: 'Valid until {{date}}', date: f.date(request.expiresAt) })
              : t('social.pay.created', { defaultValue: 'Requested {{date}}', date: f.date(request.createdAt) })}
        </Subheadline>
      </m.div>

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
            before={<IdentityAvatar address={request.address} name={request.requesterName} />}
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
          <Cell
            key="total"
            // Two lines (amount, then the fee) so "Total" never truncates on a 360 pt screen.
            after={(
              <span className="flex flex-col items-end text-right" data-testid="pay-total">
                <Headline weight="2" Component="span" className="tabular text-ds-text">{f.usdt(request.amount)}</Headline>
                {feeTrx !== undefined && (
                  <Caption level="1" className="tabular text-ds-text-secondary">
                    {t('social.pay.totalFee', { defaultValue: '+ about {{fee}}', fee: f.trx(feeTrx) })}
                  </Caption>
                )}
              </span>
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
            action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigateForward(receivePath('home', { token: 'USDT' }))}>{t('social.pay.topUp', 'Top up')}</Button>}
          >
            {t('social.pay.lowUsdtText', { defaultValue: 'You need {{amount}}.', amount: f.usdt(request.amount) })}
          </InlineStatus>
        )}
        {!blocked && !lowUsdt && lowTrx && feeTrx !== undefined && (
          <InlineStatus
            tone="danger"
            title={t('social.pay.lowTrx', 'Not enough TRX for the fee')}
            action={<Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)}>{t('social.pay.exchangeTrx', 'Exchange TRX')}</Button>}
          >
            {t('social.pay.lowTrxText', { defaultValue: 'The fee is about {{fee}}. You have {{have}}.', fee: f.trx(feeTrx), have: f.trx(wallet.balances.TRX) })}
          </InlineStatus>
        )}

      </div>

      {external && (
        <SigningSheet
          open={sheet.open}
          onOpenChange={open => !open && sheet.close()}
          steps={payRequestSteps(request, info.data)}
          onSign={() => void pay()}
          signing={sheet.signing}
          error={sheet.error}
          onDismissError={sheet.dismissError}
        />
      )}
      {!isNative && (
        <div className="mt-auto pt-4">
          {blocked
            ? <Button mode="plain" size="l" stretched onClick={onDone}>{t('social.common.close', 'Close')}</Button>
            : (
                <Button mode="filled" size="l" stretched disabled={!canPay} loading={flow.phase === 'paying'} onClick={startPay}>
                  {t('social.pay.cta', { defaultValue: 'Pay {{amount}}', amount: f.usdt(request.amount) })}
                </Button>
              )}
        </div>
      )}
    </div>
  )
}

function PaidRequest({ request, flow, onDone }: { request: PaymentRequest & { amount: number }, flow: Extract<PayFlow, { phase: 'sent' }>, onDone: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const payer = useWallet()
  const status = useChainStatus(flow.txid)
  const confirmed = status === 'confirmed'
  const [remind, setRemind] = useState(false)
  const receipt = useIncomingRequestStore(s => s.receipt)
  const setReceipt = useIncomingRequestStore(s => s.setReceipt)
  const setFlow = usePayFlowStore(s => s.set)

  useEffect(() => {
  }, [confirmed])

  const choose = usePayFlowStore(s => s.choose)
  const done = () => {
    setFlow(request.id, { phase: 'idle' })
    choose(request.id, null)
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
                ? t('social.pay.paidTo', { defaultValue: 'Sent to {{name}}', name: request.requesterName ?? (request.address ? shortAddress(request.address, 6, 6) : t('social.pay.unknownRequester', 'Payment request')) })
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
            isExternalWallet(payer)
              ? t('send.timeline.signedIn', { defaultValue: 'Signed in {{wallet}}', wallet: walletKindLabel(payer) })
              : t('social.pay.stepSigned', 'Signed with your passcode'),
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

      {SHIPPED.payReminders && confirmed && (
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
