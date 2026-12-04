/* eslint-disable ts/no-use-before-define */
import type { TransferInfoResponse } from '@/kernel/api'
import type { Signer } from '@/kernel/signer'
import type { Balances } from '@/kernel/tron/model/types'
import type { AppErrorInfo } from '@/shared/lib/api-error'
import type { UseQueryResult } from '@tanstack/react-query'
import type { UseFormReturn } from 'react-hook-form'
import type { FeeRange } from '../model/useFeeRange'
import type { TransferOutcome } from '../model/useUsdtTransfer'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { isSignerError } from '@/kernel/signer'
import { isAccountActivated } from '@/kernel/tron'

import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { track } from '@/shared/lib/analytics'
import { getErrorInfo } from '@/shared/lib/api-error'
import { hapticNotify, holdClosingConfirmation, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import ShinyButton from '@/shared/magicui/shiny-button'
import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'
import { useAlert } from '@/shared/ui/alert/Alert'
import { Button } from '@/shared/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer'
import { ErrorState } from '@/shared/ui/error-state'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form'
import { FormattedNumber } from '@/shared/ui/formatted-number'
import { Input } from '@/shared/ui/input'
import { QrScannerButton } from '@/shared/ui/qr-scanner-button'
import { Separator } from '@/shared/ui/separator'
import { Skeleton } from '@/shared/ui/skeleton'
import { truncateString } from '@/shared/utils/truncateString'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, LucideArrowDown, Wallet2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { TronWeb } from 'tronweb'
import { navigate } from 'wouter/use-browser-location'
import { z } from 'zod'
import { reportOutcome } from '../../model/outcome'
import { useSigningProgress } from '../../model/signing'
import { useObtainSigner } from '../../model/useSigner'
import { ExternalSignNotice } from '../../ui/ExternalSignNotice'
import { SigningSheet, useSignButtonText } from '../../ui/SigningSheet'
import { useFeeRange } from '../model/useFeeRange'
import { useTrxTransfer } from '../model/useTrxTransfer'
import { useTrc20Transfer } from '../model/useUsdtTransfer'
import { TokenPicker } from './TokenPicker'
import { TrxPurchaseLink } from './TrxPurchaseLink'

// Module-scoped in-flight guard, keyed by transfer intent (token→recipient→
// amount). Unlike a component-local ref it survives the unmount/remount that the
// passcode-auth navigation and the in-progress-screen navigation force, so a
// back-navigation re-tap of Send cannot dispatch a second broadcast of the same
// transfer while the first is still in flight. This is the client-side backstop
// until the relay exposes an Idempotency-Key (which is the real fix, since the
// standard-fee retry broadcasts directly on-chain, bypassing server dedup).
const inFlightTransfers = new Set<string>()

// Validation schema for form fields
const tronAddressRegex = /^T[1-9A-HJ-NP-Za-km-z]{33}$/

const BANDWIDTH_COST = 0.345
/** Sending TRX to an address that doesn't exist yet: 1 TRX activation + 0.1 TRX bandwidth. */
const NEW_ACCOUNT_COST = 1.1
const TRANSACTION_FEE = 13.5

/** Display rounding for fees: at most 2 decimals. */
function formatFee(value: number): string {
  return String(Math.round(value * 100) / 100)
}

/**
 * Largest amount the user can send with MAX. TRX transfers burn bandwidth
 * (paid in TRX when the free daily bandwidth is used up), plus the activation
 * fee when the recipient is a new address, so MAX keeps `trxReserve` back;
 * the same cost is checked before enabling Send (C3).
 */
function getMaxAmount(token: string, balance: number, trxReserve: number): number {
  if (token !== AVAILABLE_TOKENS.TRX)
    return balance
  return Math.max(0, Math.floor((balance - trxReserve) * 1e6) / 1e6)
}

const formSchema = z.object({
  address: z
    .string()
    .refine(address => tronAddressRegex.test(address), {
      message: 'transfer.error.invalidTrc20AddressFormat',
    })
    .refine(address => TronWeb.isAddress(address), {
      message: 'transfer.error.addressNotExist',
    }),
  amount: z.coerce
    .number()
    .positive({ message: 'transfer.error.amountMustBePositive' }),
})

type FormFields = z.infer<typeof formSchema>

interface Props {
  /** Prefilled recipient (recent-recipient chips). Validated like a typed one. */
  initialAddress?: string
  token: string
}

export function WalletTransferForm(props: Props) {
  const [token, setToken] = useState(props.token ?? AVAILABLE_TOKENS.USDT)
  const { transferUsdt } = useTrc20Transfer()
  const { transferTrx } = useTrxTransfer()
  const obtainSigner = useObtainSigner()
  const { t } = useTranslation()
  const wallet = useWallet()
  const alert = useAlert()

  const form = useForm<FormFields>({
    resolver: zodResolver(formSchema),
    mode: 'onChange',
    defaultValues: {
      address: props.initialAddress ?? '',
      amount: '' as unknown as number,
    },
  })

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)
  const [isSigning, setIsSigning] = useState<boolean>(false)
  // Connected wallet (spec 015): a signing error shown in the SigningSheet.
  const [signError, setSignError] = useState<AppErrorInfo>()
  const signRequestOpen = useSigningProgress(s => !!s.request)
  const signButtonText = useSignButtonText()
  // Synchronous guard: two native MainButton taps can arrive before isSigning re-renders.
  const signingRef = useRef(false)
  const [formValues, setFormValues] = useState<FormFields>()
  const address = form.watch('address')
  const amount = form.watch('amount')

  // validateTransaction sets manual (business-rule) errors on submit — e.g.
  // insufficient balance or sending to your own address. These flip
  // formState.isValid to false and would keep the Send button disabled. Clear
  // them as soon as the user edits the offending field so the button recovers
  // deterministically. Only 'manual' errors are cleared, so zod schema errors
  // (invalid address / non-positive amount) keep showing normally.
  useEffect(() => {
    if (form.getFieldState('address').error?.type === 'manual')
      form.clearErrors('address')
  }, [address, form])

  useEffect(() => {
    if (form.getFieldState('amount').error?.type === 'manual')
      form.clearErrors('amount')
  }, [amount, form])

  const isAddressValid = !!address && TronWeb.isAddress(address)

  const transferInfoQuery = useQuery({
    queryKey: ['transferInfo', address],
    queryFn: () => {
      return api.transferInfo(address)
    },
    enabled: isAddressValid,
    retry: 1,
  })
  const { data: transferInfo } = transferInfoQuery

  // Fee range is shown before the address is entered (fee up front).
  const feeRangeQuery = useFeeRange()

  const { data: prevFee } = useQuery({
    queryKey: ['previous-fee', address],
    queryFn: async () => {
      const energyCount = await api.getEnergyCountByAddress(address)
      return energyCount * TRANSACTION_FEE
    },
    enabled: isAddressValid,
  })

  const isUsdtToken = token === AVAILABLE_TOKENS.USDT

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

  const validateTransaction = useCallback(
    (values: FormFields): boolean => {
      const sourceBalance
        = wallet.balances[token as keyof typeof wallet.balances]
      const feeBalance = wallet.balances.TRX

      if (values.amount > sourceBalance) {
        form.setError('amount', {
          type: 'manual',
          message: t('transfer.error.insufficientBalance', { token }),
        })
        toast.error(t('transfer.error.notEnoughBalance'))
        return false
      }

      if (
        isUsdtToken
        && transferInfo?.fee
        && feeBalance < transferInfo?.fee + BANDWIDTH_COST
      ) {
        toast.error(t('transfer.error.insufficientBalance', { token: 'TRX' }))
        return false
      }

      if (values.address === wallet.address) {
        form.setError('address', {
          type: 'manual',
          message: t('transfer.error.cannotUseOwnAddress'),
        })
        toast.error(t('transfer.error.cannotUseOwnAddress'))
        return false
      }

      form.clearErrors(['amount', 'address'])
      return true
    },
    [form, isUsdtToken, t, token, transferInfo?.fee, wallet],
  )

  const handleFormSubmit = useCallback(
    (values: FormFields) => {
      if (validateTransaction(values)) {
        setFormValues(values)
        setIsDrawerOpen(true)
      }
      else {
        hapticNotify('error')
      }
    },
    [validateTransaction],
  )

  // Maps a transfer attempt to what the user sees on the result screen.
  // `indeterminate` (may be on-chain) is never shown as "Failed".
  const showOutcome = useCallback(
    (outcome: TransferOutcome) => {
      if (outcome.status === 'success') {
        reportOutcome({ kind: 'transfer', status: 'submitted', token, txid: outcome.txid })
        return
      }
      // The user pressed Cancel on the signing prompt: not an error, nothing
      // was sent. Back to where they were (spec 007).
      // Signing happens in the SigningSheet, which stays open (spec 015).
      if (outcome.status === 'rejected' && isSignerError(outcome.error) && outcome.error.code === 'WALLET_CANCELLED') {
        toast(t('ownWallet.cancelled', { defaultValue: 'Cancelled. Nothing was sent.' }))
        return
      }
      // Any other signing error: shown in the sheet with Try again; nothing was sent.
      if (outcome.status === 'rejected' && isSignerError(outcome.error) && isExternalWallet(wallet)) {
        setSignError(getErrorInfo(outcome.error))
        return
      }
      reportOutcome({
        kind: 'transfer',
        status: outcome.status === 'indeterminate' ? 'unknown' : 'failed',
        token,
        txid: outcome.status === 'indeterminate' ? outcome.txid : undefined,
        error: getErrorInfo(outcome.error),
      })
    },
    [token, wallet],
  )

  const handleAuthenticateAndSign = async () => {
    if (isSigning || signingRef.current)
      return
    signingRef.current = true
    setIsSigning(true)
    setSignError(undefined)
    try {
      if (!formValues?.address || !formValues.amount)
        return
      // In-app wallet: passcode, then the key signs locally (as before).
      // Connected wallet: restore the connection; nothing to unlock.
      let signer: Signer
      try {
        signer = await obtainSigner()
      }
      catch (error) {
        if (isSignerError(error) && error.code === 'WALLET_NOT_CONNECTED' && isExternalWallet(wallet)) {
          toast.error(t('ownWallet.error.reconnect', { defaultValue: 'Reconnect your wallet to continue.' }))
          navigate(`${ROUTES.CONNECT_WALLET}?reconnect=${wallet.kind}&address=${wallet.address}`)
          return
        }
        showOutcome({ status: 'rejected', error })
        return
      }

      track('transfer_started', {
        token,
        optimized: isUsdtToken ? (transferInfo?.optimization ?? true) : false,
      })

      // A previous attempt of this exact transfer is still running: its
      // result is not known yet, so do not say "failed".
      if (inFlightTransfers.has(`${token}:${formValues.address}:${formValues.amount}`)) {
        showOutcome({ status: 'indeterminate', error: new Error('Transfer already in progress') })
        return
      }

      try {
        const outcome = await handleProcessTransaction(
          formValues.address,
          formValues.amount,
          signer,
        )

        if (!outcome) {
          showOutcome({ status: 'rejected', error: new Error('Transfer was not started: fee details are missing') })
          return
        }

        showOutcome(outcome)

        // status === 'rejected': the backend did not broadcast, so it is safe
        // to offer a retry with the standard fee (USDT only). Not when the
        // wallet refused or failed to sign: the relay was never asked.
        // Not for a connected wallet either: its relayed USDT tx stays valid
        // for ~15 min, so a direct resend could pay the recipient twice if the
        // 4xx came after the tx was forwarded (spec 007).
        if (outcome.status === 'rejected' && token === AVAILABLE_TOKENS.USDT && !isSignerError(outcome.error) && !signer.external) {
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

  const processTransferResult = (
    address: string,
    amount: number,
    signer: Signer,
  ) => {
    alert.setState({
      title: t('transfer.error.alert.title'),
      description: (
        <span>
          {t('transfer.error.alert.description')}
          {' '}
          <br />
          <span className="text-md font-bold">
            (~
            {prevFee}
            {' '}
            {AVAILABLE_TOKENS.TRX}
            )
          </span>
          ?
        </span>
      ),
    })
    alert.setIsOpen(true)
    alert.setActions({
      async handleContinue() {
        // Retry with the standard (non-optimized) fee. Only reached when the
        // optimized attempt was cleanly rejected (never broadcast).
        const retry = await handleProcessTransaction(
          address,
          amount,
          signer,
          false,
        )

        showOutcome(
          retry ?? { status: 'rejected', error: new Error('Transfer was not started: fee details are missing') },
        )
      },
    })
  }

  const handleProcessTransaction = useCallback(
    async (
      address: string,
      amount: number,
      signer: Signer,
      optimization?: boolean,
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
            return await transferUsdt({
              recipientAddress: address,
              depositAddress: transferInfo.address,
              transferAmount: amount,
              transactionFee: transferInfo.fee,
              signer,
              optimization: optimization ?? transferInfo.optimization,
            })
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
        releaseClosing()
      }
    },
    [token, transferInfo, transferTrx, transferUsdt],
  )

  const sourceBalance = wallet.balances[token as keyof typeof wallet.balances]
  const usdtFee = transferInfo?.fee ? transferInfo.fee + BANDWIDTH_COST : undefined
  const amountNumber = Number(amount) || 0

  // Why Send is disabled, in user words. Shown under the button.
  const disabledReason = ((): string | undefined => {
    const { errors } = form.formState
    if (!address)
      return t('transfer.disabledReason.enterAddress')
    if (errors.address?.message)
      return t(errors.address.message)
    if (!amountNumber)
      return t('transfer.disabledReason.enterAmount')
    if (errors.amount?.message)
      return t(errors.amount.message, { value: 0.1 })
    if (address === wallet.address)
      return t('transfer.error.cannotUseOwnAddress')
    if (amountNumber > sourceBalance)
      return t('transfer.error.insufficientBalance', { token })
    if (token === AVAILABLE_TOKENS.TRX && amountNumber + trxFee > sourceBalance + 1e-9)
      return t('transfer.disabledReason.keepTrxForFee', { fee: formatFee(trxFee) })
    if (isUsdtToken) {
      if (transferInfoQuery.isError)
        return t('transfer.disabledReason.feeUnavailable')
      if (!transferInfo)
        return t('transfer.error.waitForFeeToLoad')
      if (usdtFee && wallet.balances.TRX < usdtFee) {
        return t('transfer.disabledReason.notEnoughTrxForFee', {
          fee: formatFee(usdtFee),
          balance: formatFee(wallet.balances.TRX),
        })
      }
    }
    return undefined
  })()

  // USDT needs the relay fee/deposit address before a sign can succeed;
  // TRX transfers do not depend on transferInfo.
  const canSign = !isUsdtToken || !!transferInfo?.fee

  // Native MainButton: "Send" on the form, "Sign" while the confirm drawer is
  // open. The in-page buttons stay as the fallback where it is unavailable.
  const external = isExternalWallet(wallet)
  // Connected wallet: the sheet has its own Cancel / Try again while a request
  // is open or an error shows, so the native button steps aside then.
  const isNativeButton = useMainButton(isDrawerOpen && external && (signError || signRequestOpen)
    ? null
    : isDrawerOpen
      ? {
          text: external ? signButtonText : t('transfer.button.sign'),
          onClick: handleAuthenticateAndSign,
          enabled: canSign,
          loading: isSigning,
        }
      : {
          text: t('transfer.button.send'),
          onClick: () => form.handleSubmit(handleFormSubmit)(),
          // Same rule as the in-page Send (the reason stays visible under it).
          enabled: form.formState.isValid && !disabledReason,
        })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleFormSubmit)}
        className="h-full flex flex-col justify-between"
      >
        <div className="space-y-2">
          <div className="relative py-3 space-y-4">
            <AddressInput form={form} />

            <TokenAmountInput
              form={form}
              balances={wallet.balances}
              token={token}
              onTokenChange={setToken}
              trxReserve={trxFee}
            />
          </div>

          {isUsdtToken && (
            <TrxPurchaseLink
              need={usdtFee}
              balances={wallet.balances}
            />
          )}

          <div className="flex flex-col gap-4 bg-secondary/50 p-4 rounded-md">
            <div className="flex items-center justify-between">
              <span className="text-sm">
                {t('transfer.available')}
                :
              </span>
              <span className="text-sm">
                {sourceBalance}
                {' '}
                {token}
              </span>
            </div>

            <TransferFee
              isUsdt={isUsdtToken}
              hasAddress={isAddressValid}
              infoQuery={transferInfoQuery}
              rangeQuery={feeRangeQuery}
              prevFee={prevFee}
              trxFee={trxFee}
              isNewRecipient={isNewRecipient}
            />

            <Separator className="mt-2" />

            <div className="flex items-center justify-between gap-2">
              <span className="text-lg">
                {t('transfer.total')}
                :
              </span>
              <span className="text-lg text-right">
                {amountNumber}
                {' '}
                {token}
                {isUsdtToken && usdtFee && transferInfo?.optimization !== false && (
                  <span className="block text-sm text-muted-foreground">
                    {t('transfer.feeState.plusFee', { fee: formatFee(usdtFee) })}
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Button
            className={cn('w-full dark:text-white bg-secondary/80 dark:border-neutral-500', isNativeButton && 'hidden')}
            variant="outline"
            type="submit"
            disabled={!form.formState.isValid || !!disabledReason}
          >
            {t('transfer.button.send')}
          </Button>
          {disabledReason && (
            <p className="text-center text-sm text-muted-foreground" aria-live="polite">
              {disabledReason}
            </p>
          )}
        </div>

        {external && (
          <SigningSheet
            open={isDrawerOpen}
            onOpenChange={(open) => {
              setIsDrawerOpen(open)
              if (!open)
                setSignError(undefined)
            }}
            steps={formValues
              ? token === AVAILABLE_TOKENS.USDT && transferInfo?.optimization !== false && transferInfo?.fee !== undefined && transferInfo.address
                ? [
                    { purpose: 'payment', amount: formValues.amount, token: 'USDT', to: formValues.address },
                    { purpose: 'fee', amount: transferInfo.fee, token: 'TRX', to: transferInfo.address },
                  ]
                : [{ purpose: token === AVAILABLE_TOKENS.USDT ? 'payment' : 'trx', amount: formValues.amount, token: token as 'USDT' | 'TRX', to: formValues.address }]
              : []}
            onSign={handleAuthenticateAndSign}
            signing={isSigning}
            error={signError}
            onDismissError={() => setSignError(undefined)}
            nativeButton={isNativeButton}
          />
        )}
        {!external && (
          <TransactionDrawer
            token={token}
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            values={formValues}
            walletAddress={wallet.address}
            externalKind={isExternalWallet(wallet) ? wallet.kind : undefined}
            fee={transferInfo?.optimization === false ? undefined : transferInfo?.fee}
            depositAddress={transferInfo?.address}
            onSign={handleAuthenticateAndSign}
            isSigning={isSigning}
            canSign={canSign}
            isNativeSign={isNativeButton}
          />
        )}
      </form>
    </Form>
  )
}

function ReducedFee({
  fee,
  prevFee,
}: {
  fee: number
  prevFee: number | undefined
}) {
  return (
    <div className="flex items-center space-x-1">
      {!!prevFee && prevFee > fee && (
        <span className="text-muted-foreground line-through text-md">
          <FormattedNumber number={prevFee} />
        </span>
      )}
      <span className="flex text-md">
        {formatFee(fee)}
        {' '}
        {AVAILABLE_TOKENS.TRX}
      </span>
    </div>
  )
}

function FeeRowSkeleton({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between">
      <span>
        {label}
        :
      </span>
      <Skeleton className="h-5 w-24" />
    </div>
  )
}

/**
 * Fee block of the Send form. Shows the fee before the form is complete:
 * the relay fee range until the address is known, then the exact fee, and
 * why it is higher when the recipient holds no USDT.
 */
function TransferFee({
  isUsdt,
  hasAddress,
  infoQuery,
  rangeQuery,
  prevFee,
  trxFee,
  isNewRecipient,
}: {
  isUsdt: boolean
  hasAddress: boolean
  infoQuery: UseQueryResult<TransferInfoResponse>
  rangeQuery: UseQueryResult<FeeRange>
  prevFee: number | undefined
  trxFee: number
  isNewRecipient: boolean
}) {
  const { t } = useTranslation()
  const range = rangeQuery.data
  const label = isUsdt ? t('transfer.fee') : t('transfer.feeState.networkFee')

  if (!isUsdt) {
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span>
            {label}
            :
          </span>
          <span className="text-md">
            {isNewRecipient
              ? t('transfer.feeState.about', { fee: formatFee(trxFee) })
              : t('transfer.feeState.upTo', { fee: formatFee(trxFee) })}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {isNewRecipient ? t('transfer.feeState.newAccount') : t('transfer.feeState.trxHint')}
        </p>
      </div>
    )
  }

  if (hasAddress) {
    if (infoQuery.isError) {
      return (
        <ErrorState
          title={t('transfer.feeState.errorTitle')}
          description={t('transfer.feeState.errorDescription')}
          error={getErrorInfo(infoQuery.error)}
          actions={(
            <Button type="button" size="sm" variant="outline" onClick={() => infoQuery.refetch()}>
              {t('transfer.feeState.retry')}
            </Button>
          )}
        />
      )
    }
    const info = infoQuery.data
    if (!info)
      return <FeeRowSkeleton label={label} />

    if (info.optimization === false) {
      return (
        <div className="flex items-center space-x-1 text-muted-foreground">
          <CircleAlert className="size-4 shrink-0" />
          <span className="text-sm">{t('transfer.optimizationDisabled')}</span>
        </div>
      )
    }

    const fee = info.fee + BANDWIDTH_COST
    const isHigherFee = range ? info.fee > range.minFee : false
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span>
            {label}
            :
          </span>
          <ReducedFee fee={fee} prevFee={prevFee} />
        </div>
        <p className="text-xs text-muted-foreground">{t('transfer.feeState.paidIn')}</p>
        {isHigherFee && range && (
          <p className="text-xs text-amber-400">
            {t('transfer.feeState.higherFee', {
              fee: formatFee(fee),
              base: formatFee(range.minFee + BANDWIDTH_COST),
            })}
          </p>
        )}
      </div>
    )
  }

  if (rangeQuery.isError) {
    return (
      <ErrorState
        title={t('transfer.feeState.errorTitle')}
        description={t('transfer.feeState.rangeErrorDescription')}
        error={getErrorInfo(rangeQuery.error)}
        actions={(
          <Button type="button" size="sm" variant="outline" onClick={() => rangeQuery.refetch()}>
            {t('transfer.feeState.retry')}
          </Button>
        )}
      />
    )
  }
  if (!range)
    return <FeeRowSkeleton label={label} />

  const min = formatFee(range.minFee + BANDWIDTH_COST)
  const max = formatFee(range.maxFee + BANDWIDTH_COST)
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span>
          {label}
          :
        </span>
        <span className="text-md">
          {min === max
            ? t('transfer.feeState.about', { fee: min })
            : t('transfer.feeState.aboutRange', { min, max })}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{t('transfer.feeState.paidIn')}</p>
      {min !== max && (
        <p className="text-xs text-muted-foreground">{t('transfer.feeState.rangeHint', { min, max })}</p>
      )}
    </div>
  )
}

// Address input component
function AddressInput({ form }: { form: UseFormReturn<FormFields> }) {
  const { t } = useTranslation()

  return (
    <FormField
      control={form.control}
      name="address"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-lg primary-gradient">
            {t('transfer.sendTo')}
          </FormLabel>
          <FormControl>
            <div className="relative">
              <Input
                {...field}
                placeholder={t('transfer.address')}
                className="h-14 bg-transparent pr-12 text-[12px] dark:border-white/40"
              />
              <QrScannerButton
                setValue={value => form.setValue('address', value)}
                className="absolute top-1/2 -translate-y-1/2 right-1"
                size={7}
              />
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

// Token amount input component
const TokenAmountInput: React.FC<{
  form: UseFormReturn<FormFields>
  balances: Balances
  token: string
  onTokenChange: (token: string) => void
  trxReserve: number
}> = ({ form, balances, token, onTokenChange, trxReserve }) => {
  const { t } = useTranslation()

  return (
    <FormField
      control={form.control}
      name="amount"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-lg primary-gradient">
            {t('transfer.amount')}
          </FormLabel>
          <FormControl>
            <div className="relative">
              <Input
                className="bg-transparent h-14 text-lg dark:border-white/40 placeholder:text-sm"
                type="number"
                min="0"
                inputMode="decimal"
                pattern="[0-9]*"
                step="any"
                placeholder={t('transfer.amount')}
                {...field}
                // temporary
                onFocus={(e) => {
                  const value = e.target.value
                  if (+value === 0) {
                    form.setValue(
                      'amount',
                      value.replace(/^0+/, '') as unknown as number,
                    )
                  }
                }}
              />
              <div
                className="absolute top-1/2 right-24 -translate-y-1/2 text-sm dark:text-white text-blue-500"
                role="button"
                onClick={() => {
                  // Revalidate so Send enables/disables right away (C4).
                  form.setValue(
                    'amount',
                    getMaxAmount(token, balances[token as keyof typeof balances], trxReserve),
                    { shouldValidate: true, shouldDirty: true, shouldTouch: true },
                  )
                }}
              >
                MAX
              </div>

              <div className="absolute top-1/2 right-3 -translate-y-1/2">
                <TokenPicker value={token} onValueChange={onTokenChange} />
              </div>
            </div>
          </FormControl>
          <FormMessage tOptions={{ value: 0.1 }} />
          {token === AVAILABLE_TOKENS.TRX && (
            <p className="text-xs text-muted-foreground">
              {t('transfer.feeState.maxKeepsFee', { fee: formatFee(trxReserve) })}
            </p>
          )}
        </FormItem>
      )}
    />
  )
}

// Transaction drawer component
const TransactionDrawer: React.FC<{
  token: string
  isOpen: boolean
  onClose: () => void
  values?: FormFields
  walletAddress: string
  /** Set for a connected wallet: the drawer explains the wallet prompts. */
  externalKind?: string
  fee?: number
  depositAddress?: string
  onSign: () => void
  isSigning: boolean
  canSign: boolean
  isNativeSign: boolean
}> = ({
  token,
  isOpen,
  onClose,
  values,
  walletAddress,
  externalKind,
  fee,
  depositAddress,
  onSign,
  isSigning,
  canSign,
  isNativeSign,
}) => {
  const { t } = useTranslation()

  return (
    <Drawer open={isOpen} onClose={onClose}>
      <DrawerContent className="px-6 h-fit max-h-[92%] overflow-y-auto">
        <DrawerHeader>
          <DrawerTitle>{t('transfer.confirm')}</DrawerTitle>
        </DrawerHeader>
        <div className="flex flex-col items-center">
          <h2 className="text-2xl primary-gradient">{t('transfer.title')}</h2>
          <h3 className="font-bold text-xl mt-2 space-x-2">
            <span>{values?.amount}</span>
            <span>{token}</span>
          </h3>
          <div className={cn('flex flex-col items-center', externalKind ? 'mt-4' : 'mt-12')}>
            <TransactionAlert
              title={t('transfer.from')}
              description={walletAddress}
            />
            <LucideArrowDown className="my-4" />
            <TransactionAlert
              title={t('transfer.to')}
              description={values?.address ?? ''}
            />
          </div>
        </div>
        {externalKind && values && (
          <ExternalSignNotice
            className="mt-6"
            steps={token === AVAILABLE_TOKENS.USDT && fee !== undefined && depositAddress
              ? [
                  { purpose: 'payment', amount: values.amount, token: 'USDT', to: values.address },
                  { purpose: 'fee', amount: fee, token: 'TRX', to: depositAddress },
                ]
              : [{ purpose: token === AVAILABLE_TOKENS.USDT ? 'payment' : 'trx', amount: values.amount, token: token as 'USDT' | 'TRX', to: values.address }]}
          />
        )}
        <DrawerFooter className={cn('space-y-2', externalKind ? 'mt-4' : 'mt-10')}>
          {!isNativeSign && (
            <ShinyButton
              text={t('transfer.button.sign')}
              onClick={onSign}
              disabled={isSigning || !canSign}
            />
          )}
          <DrawerClose asChild>
            <Button variant="outline" onClick={onClose}>
              {t('transfer.button.reject')}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

// Transaction alert component
const TransactionAlert: React.FC<{ title: string, description: string }> = ({
  title,
  description,
}) => (
  <Alert>
    <Wallet2 className="h-4 w-4" />
    <AlertTitle>{title}</AlertTitle>
    <AlertDescription>{truncateString(description, 14)}</AlertDescription>
  </Alert>
)
