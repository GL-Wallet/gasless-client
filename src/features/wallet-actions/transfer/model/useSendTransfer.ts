import type { AmountIssue } from './amount'
import type { SendDraft } from './send-draft'
import type { TransferOutcome } from './useUsdtTransfer'
import type { Signer } from '@/kernel/signer'
import type { AppErrorInfo } from '@/shared/lib/api-error'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createElement, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useAddressBookStore } from '@/features/social/model/address-book'
import { rememberSentTransfer } from '@/features/social/model/sent-transfers'
import { api } from '@/kernel/api'
import { isAuthCancelled } from '@/kernel/auth'
import { isSignerError } from '@/kernel/signer'
import { isAccountActivated } from '@/kernel/tron'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { track } from '@/shared/lib/analytics'
import { AppError, getErrorInfo } from '@/shared/lib/api-error'
import { describeError, isRelayRefusal } from '@/shared/lib/error-copy'
import { setPasscodeReason } from '@/shared/lib/passcode-reason'
import { holdClosingConfirmation } from '@/shared/lib/telegram'
import { isTronAddress } from '@/shared/lib/tron-address'
import { useAlert } from '@/shared/ui/alert/Alert'
import { reportOutcome } from '../../model/outcome'
import { useObtainSigner } from '../../model/useSigner'
import { checkAmount, formatAmountInput, maxUnits, numberToUnits, toSignerAmount, toUnits, unitsToAmount } from './amount'
import { isQuoteFresh, quoteRefreshInterval, relayFeeRose } from './quote'
import { looksLikeTronAddress, parseUsername, shortAddress } from './recipient'
import { useSendDraft } from './send-draft'
import { isNewUsdtRecipient, rememberSendSummary } from './send-summary'
import { useFeeRange } from './useFeeRange'
import { useTrxTransfer } from './useTrxTransfer'
import { useTrc20Transfer } from './useUsdtTransfer'

// Module-scoped in-flight guard, keyed by transfer intent (token→recipient→
// amount). Unlike a component-local ref it survives the unmount/remount that the
// passcode-auth navigation and the in-progress-screen navigation force, so a
// back-navigation re-tap of Send cannot dispatch a second broadcast of the same
// transfer while the first is still in flight. This is the client-side backstop
// until the relay exposes an Idempotency-Key (which is the real fix, since the
// standard-fee retry broadcasts directly on-chain, bypassing server dedup).
// (Moved unchanged from WalletTransferForm.tsx.)
const inFlightTransfers = new Set<string>()

const inFlightListeners = new Set<() => void>()
function notifyInFlight() {
  inFlightListeners.forEach(fn => fn())
}

/**
 * True while a transfer started on this device has no outcome yet. Send shows
 * "Sending…" instead of the form then (the passcode screen returns to Send
 * while a TRX transfer is still broadcasting).
 */
export function useTransferInFlight(): boolean {
  return useSyncExternalStore(
    (fn) => {
      inFlightListeners.add(fn)
      return () => inFlightListeners.delete(fn)
    },
    () => inFlightTransfers.size > 0,
  )
}

export const BANDWIDTH_COST = 0.345
/** Sending TRX to an address that doesn't exist yet: 1 TRX activation + 0.1 TRX bandwidth. */
export const NEW_ACCOUNT_COST = 1.1
const TRANSACTION_FEE = 13.5

/** Display rounding for fees: at most 2 decimals. */
export function formatFee(value: number): string {
  return String(Math.round(value * 100) / 100)
}

/** What the recipient field still needs. */
export type RecipientIssue
  = | 'empty'
  /** "@name" typed: waiting for the lookup and the "Use" tap. */
    | 'username'
  /** Not 34 base58 characters starting with T (yet). */
    | 'format'
  /** Right shape, wrong checksum. */
    | 'checksum'
    | 'own'

export type FeeIssue = 'loading' | 'unavailable'

/** The fee as the fee row shows it. TRX amounts; `usdPerTrx` converts. */
export type FeeView
  = | { state: 'loading' }
    | { state: 'error', error: AppErrorInfo, retry: () => void, scope: 'range' | 'exact' }
  /** USDT, recipient unknown: cheapest and dearest relay fee. */
    | { state: 'range', min: number, max: number }
  /** USDT, recipient known. `higherThan` is set when an empty recipient costs more. */
    | { state: 'exact', fee: number, standard?: number, higherThan?: number }
  /** USDT, the relay turned optimisation off: the standard on-chain fee applies. */
    | { state: 'standard' }
  /** TRX transfer: bandwidth, or bandwidth plus activation for a new address. */
    | { state: 'trx', fee: number, newAccount: boolean }

export interface ConfirmValues {
  token: 'USDT' | 'TRX'
  address: string
  /** Canonical amount string as confirmed (what the user saw). */
  amountText: string
  /** The signer's number (Number(amountText), as before). */
  amount: number
  label?: string
  username?: string
  /** TRX, for the summary. */
  fee?: number
  /** USDT relay: the relay fee (TRX) the user confirmed, to spot a quote that rose. */
  relayFee?: number
  /** USDT: the relay charged its new-recipient fee (the recipient holds no USDT yet). */
  newRecipient?: boolean
}

/**
 * Everything the Send screens need, without any UI. Money logic (queries,
 * fee and reserve rules, validation, signing, the in-flight guard and outcome
 * mapping) is the sprint 1 WalletTransferForm logic, moved here unchanged;
 * the only new parts are string amounts with integer-unit comparisons and the
 * draft store that keeps the input across steps.
 */
export function useSendTransfer() {
  const draft = useSendDraft()
  const token = draft.token
  const isUsdtToken = token === AVAILABLE_TOKENS.USDT
  const { transferUsdt } = useTrc20Transfer()
  const { transferTrx } = useTrxTransfer()
  const obtainSigner = useObtainSigner()
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const alert = useAlert()
  const social = SHIPPED.socialPayments
  // The address book is its own feature: gated by its own flag, not the umbrella.
  const addressBook = SHIPPED.addressBook
  const touchContact = useAddressBookStore(store => store.touch)

  // Fresh balances when Send opens (cached ones render first).
  const fetchBalances = useWalletStore(s => s.fetchWalletBalances)
  useEffect(() => {
    if (wallet.address)
      fetchBalances(wallet.address).catch(() => {})
  }, [wallet.address, fetchBalances])

  const address = draft.input.trim()
  const typedUsername = social ? parseUsername(address) : null
  const isAddressFormatOk = looksLikeTronAddress(address)
  const isAddressValid = isAddressFormatOk && isTronAddress(address)

  const queryClient = useQueryClient()
  const transferInfoQuery = useQuery({
    queryKey: ['transferInfo', address],
    queryFn: ({ signal }) => api.transferInfo(address, { signal }),
    enabled: isAddressValid && isUsdtToken,
    retry: 1,
    // The signed quote lives 10 min (spec 009 §3): a new one before it runs out.
    refetchInterval: q => quoteRefreshInterval(q.state.data),
  })
  const { data: transferInfo } = transferInfoQuery

  // Fee range is shown before the address is entered (fee up front).
  const feeRangeQuery = useFeeRange()

  const { data: prevFee } = useQuery({
    queryKey: ['previous-fee', address],
    queryFn: async ({ signal }) => {
      const energyCount = await api.getEnergyCountByAddress(address, { signal })
      return energyCount * TRANSACTION_FEE
    },
    enabled: isAddressValid && isUsdtToken,
  })

  // TRX to an address that doesn't exist yet also pays the activation fee.
  const { data: recipientActivated } = useQuery({
    queryKey: ['account-activated', address],
    queryFn: () => isAccountActivated(address),
    enabled: isAddressValid && !isUsdtToken,
    staleTime: 60_000,
  })
  // Unknown (still loading, or the lookup failed) counts as new: reserve the activation fee
  // rather than let MAX build a tx the network rejects.
  const isNewRecipient = !isUsdtToken && isAddressValid && recipientActivated !== true
  const trxFee = isNewRecipient ? NEW_ACCOUNT_COST : BANDWIDTH_COST

  // USD prices: USDT is pegged; TRX from /exchange/info (rate = TRX per USDT). Same cache as Home.
  const { data: exchangeInfo } = useQuery({
    queryKey: ['exchange-info'],
    queryFn: api.exchangeInfo,
    staleTime: 60_000,
    retry: 1,
  })
  const usdPerTrx = exchangeInfo?.rate ? 1 / exchangeInfo.rate : undefined
  const usdPrice = isUsdtToken ? 1 : usdPerTrx

  // --- Amount (integer units) ---
  const balance = wallet.balances[token as keyof typeof wallet.balances] ?? 0
  const balanceUnits = numberToUnits(balance)
  const trxBalanceUnits = numberToUnits(wallet.balances.TRX)
  // MAX before the recipient is known keeps the activation fee too (unknown counts as new).
  const maxReserve = isUsdtToken ? 0 : (isAddressValid ? trxFee : NEW_ACCOUNT_COST)
  const maxAmountUnits = maxUnits(token, balanceUnits, numberToUnits(maxReserve))
  const amountText = draft.isMax ? unitsToAmount(maxAmountUnits) : draft.amount
  const amountUnits = toUnits(amountText)

  const range = feeRangeQuery.data
  const usdtFee = transferInfo?.fee ? transferInfo.fee + BANDWIDTH_COST : undefined
  const minUsdtFee = usdtFee ?? (range ? range.minFee + BANDWIDTH_COST : undefined)

  const amountIssue: AmountIssue | null = checkAmount({
    token,
    amountUnits,
    balanceUnits,
    trxBalanceUnits,
    trxReserveUnits: numberToUnits(trxFee),
    minUsdtFeeUnits: isUsdtToken && minUsdtFee !== undefined ? numberToUnits(minUsdtFee) : undefined,
  })

  // --- Recipient ---
  const recipientIssue: RecipientIssue | null = !address
    ? 'empty'
    : typedUsername
      ? 'username'
      : !isAddressFormatOk
          ? 'format'
          : !isAddressValid
              ? 'checksum'
              : address === wallet.address
                ? 'own'
                : null

  const feeIssue: FeeIssue | null = isUsdtToken && isAddressValid
    ? (transferInfoQuery.isError ? 'unavailable' : !transferInfo ? 'loading' : null)
    : null

  // USDT needs the relay fee/deposit address before a sign can succeed;
  // TRX transfers do not depend on transferInfo.
  const canSign = !isUsdtToken || !!transferInfo?.fee

  const fee: FeeView = ((): FeeView => {
    if (!isUsdtToken)
      return { state: 'trx', fee: trxFee, newAccount: isNewRecipient }
    if (isAddressValid) {
      if (transferInfoQuery.isError)
        return { state: 'error', scope: 'exact', error: getErrorInfo(transferInfoQuery.error), retry: () => void transferInfoQuery.refetch() }
      if (!transferInfo)
        return { state: 'loading' }
      if (transferInfo.optimization === false)
        return { state: 'standard' }
      const exact = transferInfo.fee + BANDWIDTH_COST
      return {
        state: 'exact',
        fee: exact,
        standard: prevFee && prevFee > exact ? prevFee : undefined,
        higherThan: range && transferInfo.fee > range.minFee ? range.minFee + BANDWIDTH_COST : undefined,
      }
    }
    if (feeRangeQuery.isError)
      return { state: 'error', scope: 'range', error: getErrorInfo(feeRangeQuery.error), retry: () => void feeRangeQuery.refetch() }
    if (!range)
      return { state: 'loading' }
    return { state: 'range', min: range.minFee + BANDWIDTH_COST, max: range.maxFee + BANDWIDTH_COST }
  })()

  /** Ready to confirm: the order is the order of the fixes the user makes. */
  const blocker = recipientIssue ?? (amountIssue?.kind === 'empty' ? amountIssue : null)
    ?? amountIssue ?? feeIssue

  // --- Draft edits ---
  const setDraft = useSendDraft(s => s.set)
  const setAmount = useCallback((amount: string) => setDraft({ amount, isMax: false }), [setDraft])
  const setMax = useCallback(() => setDraft({ isMax: true }), [setDraft])
  const setToken = useCallback((next: 'USDT' | 'TRX') => setDraft({ token: next, isMax: false }), [setDraft])
  const setRecipient = useCallback(
    (input: string, extra: Pick<SendDraft, 'label' | 'username'> = {}) =>
      setDraft({ input, label: extra.label, username: extra.username }),
    [setDraft],
  )

  // --- Confirm and sign (sprint 1 logic) ---
  const [confirmValues, setConfirmValues] = useState<ConfirmValues>()
  const [isSigning, setIsSigning] = useState<boolean>(false)
  // Connected wallet (spec 015): a signing error shown in the SigningSheet.
  const [signError, setSignError] = useState<AppErrorInfo>()
  const external = isExternalWallet(wallet)
  // Synchronous guard: two native MainButton taps can arrive before isSigning re-renders.
  const signingRef = useRef(false)

  /** Freezes what the user confirms. False when something still blocks the send. */
  const openConfirm = useCallback((): boolean => {
    if (blocker)
      return false
    setConfirmValues({
      token,
      address,
      amountText,
      amount: toSignerAmount(amountText),
      label: draft.label,
      username: draft.username,
      fee: isUsdtToken ? usdtFee : trxFee,
      relayFee: isUsdtToken ? transferInfo?.fee : undefined,
      newRecipient: isUsdtToken ? isNewUsdtRecipient(transferInfo?.fee, range?.minFee) : isNewRecipient,
    })
    return true
  }, [address, amountText, blocker, draft.label, draft.username, isNewRecipient, isUsdtToken, range?.minFee, token, transferInfo?.fee, trxFee, usdtFee])

  /**
   * The transfer info with a quote that still has time left, fetched again if
   * needed. Used right before signing: the review may have stayed open for
   * minutes, the passcode screen too.
   */
  const freshTransferInfo = useCallback(async (to: string) => {
    const key = ['transferInfo', to]
    const cached = queryClient.getQueryData<typeof transferInfo>(key)
    if (cached && isQuoteFresh(cached))
      return cached
    return queryClient.fetchQuery({ queryKey: key, queryFn: ({ signal }) => api.transferInfo(to, { signal }), staleTime: 0 })
  }, [queryClient])

  const closeConfirm = useCallback(() => {
    setConfirmValues(undefined)
    setSignError(undefined)
  }, [])
  const dismissSignError = useCallback(() => setSignError(undefined), [])

  // Maps a transfer attempt to what the user sees on the result screen.
  // `indeterminate` (may be on-chain) is never shown as "Failed".
  const showOutcome = useCallback(
    (outcome: TransferOutcome) => {
      // The user pressed Cancel on the wallet's prompt: not an error, nothing
      // was sent. Back to the review (spec 007).
      if (outcome.status === 'rejected' && isSignerError(outcome.error) && outcome.error.code === 'WALLET_CANCELLED') {
        toast(t('ownWallet.cancelled', { defaultValue: 'Cancelled. Nothing was sent.' }))
        return
      }
      // Any other signing error of a connected wallet: shown in the SigningSheet
      // with Try again; nothing was sent.
      if (outcome.status === 'rejected' && isSignerError(outcome.error) && external) {
        setSignError(getErrorInfo(outcome.error))
        return
      }
      if (confirmValues) {
        rememberSendSummary({
          amountText: confirmValues.amountText,
          token: confirmValues.token,
          address: confirmValues.address,
          label: confirmValues.label || (confirmValues.username ? `@${confirmValues.username}` : undefined),
          fee: confirmValues.fee,
          newRecipient: confirmValues.newRecipient,
        })
      }
      if (outcome.status === 'success') {
        // 409 ALREADY_BROADCAST: the wallet had sent this tx itself; it is followed like any other.
        if (outcome.alreadyBroadcast)
          toast(t('errors.code.ALREADY_BROADCAST', 'Your wallet already sent this transfer. No fee was taken.'))
        if (addressBook && confirmValues)
          touchContact(confirmValues.address, confirmValues.username).catch(() => {})
        // Social payments (spec 016): the result page offers a receipt for this transfer.
        if (SHIPPED.receipts && confirmValues)
          rememberSentTransfer({ txid: outcome.txid, to: confirmValues.address, amount: confirmValues.amount, token: confirmValues.token, at: Date.now() })
        // The transfer is out: a new Send starts empty. A refused one keeps the
        // draft, so "Try again" on the result page comes back filled in.
        useSendDraft.getState().reset()
        reportOutcome({ kind: 'transfer', status: 'submitted', token, txid: outcome.txid })
        return
      }
      if (outcome.status === 'indeterminate')
        useSendDraft.getState().reset()
      // The fee rose (FEE_TOO_LOW, or the quote changed while signing): drop the
      // old quote so "Try again" shows the new fee to confirm.
      const info = getErrorInfo(outcome.error)
      if (info.code === 'FEE_TOO_LOW')
        void queryClient.invalidateQueries({ queryKey: ['transferInfo'] })
      reportOutcome({
        kind: 'transfer',
        status: outcome.status === 'indeterminate' ? 'unknown' : 'failed',
        token,
        txid: outcome.status === 'indeterminate' ? outcome.txid : undefined,
        error: info,
      })
    },
    [addressBook, confirmValues, external, queryClient, t, token, touchContact],
  )

  const handleProcessTransaction = useCallback(
    async (
      address: string,
      amount: number,
      signer: Signer,
      optimization?: boolean,
      /** The relay fee the user confirmed (TRX). */
      confirmFee?: number,
    ): Promise<TransferOutcome | undefined> => {
      // Only USDT goes through the relay and needs its deposit address and fee.
      if (token === AVAILABLE_TOKENS.USDT && (!transferInfo?.address || !transferInfo?.fee))
        return

      // Block a duplicate dispatch of the SAME transfer (same token→recipient→
      // amount) while one is already in flight. Survives remounts because the
      // Set is module-scoped, so a back-nav re-tap cannot double-send.
      const intentKey = `${token}:${address}:${amount}`
      if (inFlightTransfers.has(intentKey))
        return
      inFlightTransfers.add(intentKey)
      notifyInFlight()
      // Telegram asks "close anyway?" while the transfer is in flight. Module
      // scoped, so it survives the navigation to the in-progress screen.
      const releaseClosing = holdClosingConfirmation()

      try {
        switch (token) {
          case AVAILABLE_TOKENS.USDT:
            // A connected wallet signs inside the SigningSheet (spec 015).
            if (!signer.external)
              navigate(ROUTES.TRANSACTION_IN_PROGRESS)

            if (!transferInfo)
              return undefined
            {
              // The quote the user confirmed may have expired behind the
              // passcode screen: sign against a live one, never a higher fee
              // than the one confirmed. The standard-fee retry (optimization
              // false) sends directly and needs no quote.
              let info = transferInfo
              if (optimization !== false) {
                try {
                  info = await freshTransferInfo(address)
                }
                catch {
                  // Nothing was signed yet, so nothing was sent: name the failure
                  // with a table code, which keeps the retry copy (a bare transport
                  // error reads as "may already be sent").
                  return { status: 'rejected', error: new AppError('FEE_UNAVAILABLE', 'The fee quote could not be refreshed before signing', 'NOT_SENT') }
                }
              }
              // The standard-fee retry sends directly: no relay fee to compare.
              if (relayFeeRose(info.fee, confirmFee ?? transferInfo.fee, optimization)) {
                return {
                  status: 'rejected',
                  error: new AppError('FEE_TOO_LOW', 'The relay fee rose before signing', 'NOT_SENT', { requiredFee: info.fee }),
                }
              }
              return await transferUsdt({
                recipientAddress: address,
                depositAddress: info.address,
                transferAmount: amount,
                transactionFee: info.fee,
                signer,
                optimization: optimization ?? info.optimization,
                quoteId: info.quoteId,
              })
            }
          case AVAILABLE_TOKENS.TRX: {
            return await transferTrx({
              recipientAddress: address,
              transferAmount: amount,
              signer,
            })
          }
          default:
            console.error(`Unsupported token: ${token}`)
            return undefined
        }
      }
      finally {
        inFlightTransfers.delete(intentKey)
        notifyInFlight()
        releaseClosing()
      }
    },
    [freshTransferInfo, token, transferInfo, transferTrx, transferUsdt],
  )

  const processTransferResult = (
    address: string,
    amount: number,
    signer: Signer,
  ) => {
    alert.setState({
      title: t('transfer.error.alert.title'),
      description: createElement(
        'span',
        null,
        t('transfer.error.alert.description'),
        ' ',
        createElement('br'),
        // The standard fee may not be loaded (query failed): ask without a figure.
        // No figure when the standard fee is unknown (or a meaningless 0).
        prevFee ? createElement('span', { className: 'text-md font-bold' }, `(~${prevFee} ${AVAILABLE_TOKENS.TRX})`) : null,
        '?',
      ),
    })
    alert.setIsOpen(true)
    // One retry per alert: a second tap on Continue must not start another send.
    let continued = false
    alert.setActions({
      async handleContinue() {
        if (continued)
          return
        continued = true
        // Retry with the standard (non-optimized) fee. Only reached when the
        // optimized attempt was cleanly rejected (never broadcast).
        const retry = await handleProcessTransaction(
          address,
          amount,
          signer,
          false,
        )

        showOutcome(
          retry ?? { status: 'rejected', error: new AppError('FEE_UNAVAILABLE', 'Transfer was not started: fee details are missing', 'NOT_SENT') },
        )
      },
    })
  }

  const sign = async () => {
    if (isSigning || signingRef.current)
      return
    // The sheet froze the amount; balances may have refreshed since. Re-check
    // against the live balance and reserve before asking for the passcode.
    if (confirmValues && checkAmount({
      token: confirmValues.token,
      amountUnits: toUnits(confirmValues.amountText),
      balanceUnits,
      trxBalanceUnits,
      trxReserveUnits: numberToUnits(trxFee),
      minUsdtFeeUnits: isUsdtToken && minUsdtFee !== undefined ? numberToUnits(minUsdtFee) : undefined,
    })) {
      setConfirmValues(undefined)
      return
    }
    signingRef.current = true
    setIsSigning(true)
    setSignError(undefined)
    const formValues = confirmValues
    try {
      // USDT relay: the review may have outlived the 10-minute fee quote. Get a
      // live one first; if the fee rose, show it and ask again.
      if (formValues?.token === AVAILABLE_TOKENS.USDT && formValues.relayFee !== undefined && transferInfo?.optimization !== false) {
        const info = await freshTransferInfo(formValues.address).catch(() => undefined)
        if (!info) {
          toast.error(t('errors.code.FEE_UNAVAILABLE', 'Service busy: no fee quote right now. Nothing was sent. Try again.'))
          return
        }
        if (numberToUnits(info.fee) > numberToUnits(formValues.relayFee)) {
          setConfirmValues({ ...formValues, relayFee: info.fee, fee: info.fee + BANDWIDTH_COST })
          const copy = describeError(getErrorInfo(new AppError('FEE_TOO_LOW', 'quote rose', 'NOT_SENT', { requiredFee: info.fee })), t)
          toast(copy?.message ?? '')
          return
        }
      }
      if (formValues) {
        const who = formValues.label || (formValues.username ? `@${formValues.username}` : shortAddress(formValues.address))
        setPasscodeReason(t('send.passcodeReason', {
          defaultValue: 'Send {{amount}} {{token}} to {{name}}',
          amount: formatAmountInput(formValues.amountText, i18n.language),
          token: formValues.token,
          name: who,
        }))
      }
      // In-app wallet: passcode, then the key signs locally (as before).
      // Connected wallet: restore the connection; nothing to unlock.
      let signer: Signer
      try {
        signer = await obtainSigner().finally(() => setPasscodeReason(undefined))
      }
      catch (error) {
        // Back on the passcode screen: the form is back as it was, nothing was sent.
        if (isAuthCancelled(error))
          return
        if (isSignerError(error) && error.code === 'WALLET_NOT_CONNECTED' && isExternalWallet(wallet)) {
          toast.error(t('ownWallet.error.reconnect', { defaultValue: 'Reconnect your wallet to continue.' }))
          navigate(`${ROUTES.CONNECT_WALLET}?reconnect=${wallet.kind}&address=${wallet.address}`)
          return
        }
        showOutcome({ status: 'rejected', error })
        return
      }
      if (!formValues?.address || !formValues.amount)
        return

      track('transfer_started', {
        token,
        optimized: isUsdtToken ? (transferInfo?.optimization ?? true) : false,
      })

      // A previous attempt of this exact transfer is still running: its
      // result is not known yet, so do not say "failed".
      if (inFlightTransfers.has(`${token}:${formValues.address}:${formValues.amount}`)) {
        showOutcome({ status: 'indeterminate', error: new AppError('IN_PROGRESS', 'Transfer already in progress', 'UNKNOWN') })
        return
      }

      try {
        const outcome = await handleProcessTransaction(
          formValues.address,
          formValues.amount,
          signer,
          undefined,
          formValues.relayFee,
        )

        if (!outcome) {
          showOutcome({ status: 'rejected', error: new AppError('FEE_UNAVAILABLE', 'Transfer was not started: fee details are missing', 'NOT_SENT') })
          return
        }

        showOutcome(outcome)

        // status === 'rejected': the backend did not broadcast, so it is safe
        // to offer a retry with the standard fee (USDT only). Not when the
        // wallet refused or failed to sign: the relay was never asked.
        // Not for a connected wallet either: its relayed USDT tx stays valid
        // for ~15 min, so a direct resend could pay the recipient twice if the
        // 4xx came after the tx was forwarded (spec 007).
        // Only a relay refusal with proof nothing was sent (spec 009 §3-4:
        // outcome NOT_SENT with a relay code). Other refusals would fail the
        // same way on chain or are not the relay's fault.
        if (outcome.status === 'rejected' && token === AVAILABLE_TOKENS.USDT && !isSignerError(outcome.error) && !signer.external
          && isRelayRefusal(getErrorInfo(outcome.error))) {
          processTransferResult(
            formValues.address,
            formValues.amount,
            signer,
          )
        }
      }
      catch (error) {
        console.error(`Transaction processing error:`, error)
        // Unexpected error after the attempt started: the result is unknown.
        showOutcome({ status: 'indeterminate', error })
      }
    }
    finally {
      signingRef.current = false
      setIsSigning(false)
    }
  }

  return {
    draft,
    token,
    wallet,
    // amount
    amountText,
    amountUnits,
    balance,
    maxAmountUnits,
    maxReserve,
    amountIssue,
    usdPrice,
    usdPerTrx,
    // recipient
    address,
    typedUsername,
    isAddressValid,
    isNewRecipient,
    recipientActivated,
    recipientIssue,
    // fee
    fee,
    feeIssue,
    trxFee,
    usdtFee,
    // flow
    blocker,
    canSign,
    confirmValues,
    isSigning,
    /** Connected wallet: sign in the SigningSheet (spec 015). */
    external,
    signError,
    transferInfo,
    // actions
    setAmount,
    setMax,
    setToken,
    setRecipient,
    openConfirm,
    closeConfirm,
    dismissSignError,
    sign,
  }
}

export type SendTransfer = ReturnType<typeof useSendTransfer>
