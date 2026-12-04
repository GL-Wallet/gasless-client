/* eslint-disable ts/no-use-before-define */
import type { TransferInfoResponse } from '@/kernel/api'
import type { Balances } from '@/kernel/tron/model/types'
import type { UseFormReturn } from 'react-hook-form'
import type { TransferOutcome } from '../model/useUsdtTransfer'
import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'

import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { useAlert } from '@/shared/ui/alert/Alert'
import { Amount, formatAmount } from '@/shared/ui/amount'
import { Button } from '@/shared/ui/button'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form'
import { Input } from '@/shared/ui/input'
import { QrScannerButton } from '@/shared/ui/qr-scanner-button'
import { Cell, Section } from '@/shared/ui/section'
import { InlineStatus } from '@/shared/ui/status'
import { truncateString } from '@/shared/utils/truncateString'
import { urlJoin } from '@/shared/utils/urlJoin'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, Wallet2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { TronWeb } from 'tronweb'
import { navigate } from 'wouter/use-browser-location'
import { z } from 'zod'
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
const TRANSACTION_FEE = 13.5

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
  token: string
}

export function WalletTransferForm(props: Props) {
  const [token, setToken] = useState(props.token ?? AVAILABLE_TOKENS.USDT)
  const { transferUsdt } = useTrc20Transfer()
  const { transferTrx } = useTrxTransfer()
  const { authenticate } = useAuth()
  const { t } = useTranslation()
  const wallet = useWallet()
  const alert = useAlert()

  const form = useForm<FormFields>({
    resolver: zodResolver(formSchema),
    mode: 'onChange',
    defaultValues: {
      address: '',
      amount: '' as unknown as number,
    },
  })

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false)
  const [isSigning, setIsSigning] = useState<boolean>(false)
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

  const { data: transferInfo } = useQuery({
    queryKey: ['transferInfo', address],
    queryFn: () => {
      return api.transferInfo(address)
    },
    enabled: !!address && TronWeb.isAddress(address),
  })

  const { data: prevFee } = useQuery({
    queryKey: ['previous-fee', address],
    queryFn: async () => {
      const energyCount = await api.getEnergyCountByAddress(address)
      return energyCount * TRANSACTION_FEE
    },
    enabled: !!address && TronWeb.isAddress(address),
  })

  const isUsdtToken = token === AVAILABLE_TOKENS.USDT
  const isOptimizationEnabled
    = transferInfo?.optimization === true
      || transferInfo?.optimization === undefined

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
    },
    [validateTransaction],
  )

  const handleAuthenticateAndSign = async () => {
    if (isSigning)
      return
    setIsSigning(true)
    try {
      const passcode = await authenticate()
      if (!passcode)
        return
      if (!formValues?.address || !formValues.amount)
        return

      try {
        const outcome = await handleProcessTransaction(
          formValues.address,
          formValues.amount,
          passcode,
        )

        if (!outcome) {
          navigateToTransactionResult(undefined)
          return
        }

        if (outcome.status === 'success') {
          navigateToTransactionResult(outcome.txid)
          return
        }

        if (outcome.status === 'indeterminate') {
          // The transfer may already have been broadcast on-chain. Do NOT offer
          // a standard-fee retry — resending would double-debit the user.
          navigateToTransactionResult(undefined)
          toast.error(t('transfer.error.indeterminate'))
          return
        }

        // status === 'rejected': the backend did not broadcast, so it is safe
        // to offer a retry with the standard fee (USDT only).
        navigateToTransactionResult(undefined)
        if (token === AVAILABLE_TOKENS.USDT) {
          processTransferResult(
            formValues.address,
            formValues.amount,
            passcode,
          )
        }
      }
      catch (error) {
        console.error(`Transaction processing error:`, error)
        navigateToTransactionResult(undefined)
      }
    }
    finally {
      setIsSigning(false)
    }
  }

  const processTransferResult = (
    address: string,
    amount: number,
    passcode: string,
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
          passcode,
          false,
        )

        if (retry?.status === 'success') {
          navigateToTransactionResult(retry.txid)
          return
        }

        navigateToTransactionResult(undefined)
        if (retry?.status === 'indeterminate')
          toast.error(t('transfer.error.indeterminate'))
      },
    })
  }

  const handleProcessTransaction = useCallback(
    async (
      address: string,
      amount: number,
      passcode: string,
      optimization?: boolean,
    ): Promise<TransferOutcome | undefined> => {
      if (!transferInfo?.address || !transferInfo?.fee)
        return

      // Block a duplicate dispatch of the SAME transfer (same token→recipient→
      // amount) while one is already in flight. Survives remounts because the
      // Set is module-scoped, so a back-nav re-tap cannot double-send.
      const intentKey = `${token}:${address}:${amount}`
      if (inFlightTransfers.has(intentKey))
        return
      inFlightTransfers.add(intentKey)

      try {
        switch (token) {
          case AVAILABLE_TOKENS.USDT:
            navigate(ROUTES.TRANSACTION_IN_PROGRESS)

            return await transferUsdt({
              recipientAddress: address,
              depositAddress: transferInfo.address,
              transferAmount: amount,
              transactionFee: transferInfo.fee,
              userPasscode: passcode,
              optimization: optimization ?? transferInfo.optimization,
            })
          case AVAILABLE_TOKENS.TRX: {
            const txid = await transferTrx({
              recipientAddress: address,
              transferAmount: amount,
              userPasscode: passcode,
            })
            return txid
              ? { status: 'success', txid }
              : { status: 'rejected', error: new Error('TRX transfer failed') }
          }
          default:
            console.error(`Unsupported token: ${token}`)
            return undefined
        }
      }
      finally {
        inFlightTransfers.delete(intentKey)
      }
    },
    [token, transferInfo, transferTrx, transferUsdt],
  )

  const navigateToTransactionResult = useCallback((transactionId?: string) => {
    const resultRoute = transactionId
      ? urlJoin(ROUTES.TRANSACTION_RESULT, transactionId)
      : urlJoin(ROUTES.TRANSACTION_RESULT, 'no-txid')

    navigate(resultRoute)
  }, [])

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleFormSubmit)}
        className="flex h-full flex-col justify-between gap-6"
      >
        <div className="space-y-5">
          <AddressInput form={form} />

          <TokenAmountInput
            form={form}
            balances={wallet.balances}
            token={token}
            onTokenChange={setToken}
          />

          {isUsdtToken && (
            <TrxPurchaseLink
              need={transferInfo?.fee}
              balances={wallet.balances}
            />
          )}

          {transferInfo?.optimization === false && (
            <InlineStatus tone="warning">
              {t('transfer.optimizationDisabled')}
            </InlineStatus>
          )}

          <Section>
            <Cell
              title={t('transfer.available', 'Available')}
              after={(
                <Amount
                  className="text-ds-text"
                  value={wallet.balances[token as keyof typeof wallet.balances]}
                  token={token}
                />
              )}
            />

            {isUsdtToken && isOptimizationEnabled && (
              <Cell
                title={t('transfer.fee')}
                after={(
                  <ReducedFee
                    form={form}
                    transferInfo={transferInfo}
                    prevFee={prevFee}
                  />
                )}
              />
            )}

            <Cell
              className="min-h-14"
              title={<span className="font-semibold">{t('transfer.total')}</span>}
              after={(
                <Amount
                  size="title"
                  className={amount ? 'text-ds-text' : 'text-ds-text-tertiary'}
                  value={amount || 0}
                  token={token}
                />
              )}
            />
          </Section>
        </div>

        <Button
          variant="primary"
          size="lg"
          type="submit"
          disabled={!form.formState.isValid}
        >
          {t('transfer.button.send')}
        </Button>

        <TransactionDrawer
          token={token}
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          values={formValues}
          walletAddress={wallet.address}
          onSign={handleAuthenticateAndSign}
          isSigning={isSigning}
          // USDT needs the relay fee/deposit address before a sign can succeed;
          // TRX transfers do not depend on transferInfo.
          canSign={!isUsdtToken || !!transferInfo?.fee}
        />
      </form>
    </Form>
  )
}

/**
 * Fee row. Never renders "-": a hint before the address is valid, a skeleton
 * while the fee loads, then the old price struck through next to ours.
 */
function ReducedFee({
  transferInfo,
  prevFee,
  form,
}: {
  transferInfo: TransferInfoResponse | undefined
  prevFee: number | undefined
  form: UseFormReturn<FormFields>
}) {
  const { t } = useTranslation()
  const address = form.watch('address')

  if (!address || !TronWeb.isAddress(address)) {
    return (
      <span className="text-subhead text-ds-text-tertiary">
        {t('transfer.feeHint', 'Enter an address')}
      </span>
    )
  }

  if (!transferInfo?.fee) {
    return <Amount value={undefined} />
  }

  return (
    <span className="flex items-baseline gap-2">
      {prevFee !== undefined && (
        <span className="tabular text-subhead text-ds-text-tertiary line-through">
          {formatAmount(prevFee)}
        </span>
      )}
      <Amount
        className="font-semibold text-ds-success"
        tokenClassName="text-ds-success"
        value={transferInfo.fee + BANDWIDTH_COST}
        token={AVAILABLE_TOKENS.TRX}
      />
    </span>
  )
}

const fieldLabel = 'px-4 text-footnote font-medium uppercase tracking-wide text-ds-section-header'

// Address input component
function AddressInput({ form }: { form: UseFormReturn<FormFields> }) {
  const { t } = useTranslation()

  return (
    <FormField
      control={form.control}
      name="address"
      render={({ field, fieldState }) => (
        <FormItem className="space-y-1.5">
          <FormLabel className={fieldLabel}>
            {t('transfer.sendTo')}
          </FormLabel>
          <FormControl>
            <div className="relative">
              <Input
                {...field}
                aria-invalid={!!fieldState.error}
                autoComplete="off"
                spellCheck={false}
                placeholder={t('transfer.addressPlaceholder', 'TRON address (T...)')}
                className="h-14 pr-14 font-mono text-subhead placeholder:font-sans placeholder:text-body"
              />
              <QrScannerButton
                setValue={value => form.setValue('address', value)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
                size={6}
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
}> = ({ form, balances, token, onTokenChange }) => {
  const { t } = useTranslation()

  return (
    <FormField
      control={form.control}
      name="amount"
      render={({ field, fieldState }) => (
        <FormItem className="space-y-1.5">
          <FormLabel className={fieldLabel}>
            {t('transfer.amount')}
          </FormLabel>
          <FormControl>
            <div className="relative">
              <Input
                className="tabular h-16 pr-40 text-title2 font-semibold placeholder:font-normal"
                type="number"
                min="0"
                inputMode="decimal"
                pattern="[0-9]*"
                step="any"
                placeholder="0"
                aria-invalid={!!fieldState.error}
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
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-8 rounded-full px-3 text-footnote"
                  onClick={() => {
                    form.setValue(
                      'amount',
                      balances[token as keyof typeof balances],
                    )
                  }}
                >
                  MAX
                </Button>
                <TokenPicker value={token} onValueChange={onTokenChange} />
              </div>
            </div>
          </FormControl>
          <FormMessage tOptions={{ value: 0.1 }} />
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
  onSign: () => void
  isSigning: boolean
  canSign: boolean
}> = ({
  token,
  isOpen,
  onClose,
  values,
  walletAddress,
  onSign,
  isSigning,
  canSign,
}) => {
  const { t } = useTranslation()

  return (
    <Drawer open={isOpen} onClose={onClose}>
      <DrawerContent className="h-fit px-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
        <DrawerHeader className="pb-2">
          <DrawerTitle className="text-center text-headline">{t('transfer.confirm')}</DrawerTitle>
        </DrawerHeader>
        <div className="flex flex-col items-center pb-6">
          <p className="text-subhead text-ds-text-secondary">{t('transfer.title')}</p>
          <Amount size="display" className="mt-1" value={values?.amount} token={token} />
        </div>
        <Section>
          <Cell
            before={<Wallet2 className="size-5 text-ds-text-secondary" />}
            title={t('transfer.from')}
            after={<span className="tabular font-mono text-subhead">{truncateString(walletAddress, 14)}</span>}
          />
          <Cell
            before={<ArrowDown className="size-5 text-ds-text-secondary" />}
            title={t('transfer.to')}
            after={<span className="tabular font-mono text-subhead text-ds-text">{truncateString(values?.address ?? '', 14)}</span>}
          />
        </Section>
        <DrawerFooter className="mt-4 gap-2 px-0 pb-0">
          <Button
            variant="primary"
            size="lg"
            onClick={onSign}
            isLoading={isSigning}
            disabled={!canSign}
          >
            {t('transfer.button.sign')}
          </Button>
          <DrawerClose asChild>
            <Button variant="ghost" size="lg" onClick={onClose}>
              {t('transfer.button.reject')}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
