/* eslint-disable ts/no-use-before-define */
import type { Balances } from '@/kernel/tron'
import type { UseFormReturn } from 'react-hook-form'
import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { hapticNotify, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import ShinyButton from '@/shared/magicui/shiny-button'

import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert'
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
  FormMessage,
} from '@/shared/ui/form'
import { FormattedNumber } from '@/shared/ui/formatted-number'
import { Input } from '@/shared/ui/input'
import { Separator } from '@/shared/ui/separator'
import { Skeleton } from '@/shared/ui/skeleton'
import { truncateString } from '@/shared/utils/truncateString'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, Check, ChevronRight, Wallet2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { useExchange } from '../model/useExchange'

const formSchema = z.object({
  amount: z.coerce
    .number()
    .min(10, { message: 'exchange.error.youMustEnterAtLeast' })
    .positive({ message: 'exchange.error.amountMustBePositive' }),
})

type FormFields = z.infer<typeof formSchema>

export function WalletExchangeForm() {
  const [isDrawerOpened, setIsDrawerOpened] = useState(false)
  const [isSigning, setIsSigning] = useState(false)
  // Synchronous guard: two native taps can arrive before isSigning re-renders.
  const signingRef = useRef(false)

  const { t } = useTranslation()

  const { exchange } = useExchange()
  const wallet = useWallet()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: 0,
    },
  })

  // Rate and fee are loaded when the screen opens; failures show ErrorState.
  const exchangeInfoQuery = useQuery({
    queryKey: ['exchange-info'],
    queryFn: () => api.exchangeInfo(),
    retry: 1,
  })
  const exchangeInfo = exchangeInfoQuery.data

  const amount = Number(form.watch('amount')) || 0
  const receive
    = exchangeInfo && amount - exchangeInfo.fee > 0
      ? (amount - exchangeInfo.fee) * exchangeInfo.rate
      : 0

  const handleSubmit = (values: FormFields) => {
    if (!exchangeInfo)
      return

    const balance
      = wallet.balances[AVAILABLE_TOKENS.USDT as keyof typeof wallet.balances]

    if (values.amount > balance) {
      form.setError('amount', {
        type: 'manual',
        message: t('exchange.error.insufficientBalance', {
          token: AVAILABLE_TOKENS.USDT,
        }),
      })
      toast.error(t('exchange.error.notEnoughBalance'))
      hapticNotify('error')
      return
    }

    if (values.amount < exchangeInfo.minAmount) {
      form.setError('amount', {
        type: 'manual',
        message: t('exchange.error.youMustEnterAtLeast', {
          value: exchangeInfo.minAmount,
        }),
      })
      return
    }

    form.clearErrors('amount')
    setIsDrawerOpened(true)
  }

  const handleSign = async () => {
    const amount = +form.getValues('amount')
    if (signingRef.current || !exchangeInfo || amount < exchangeInfo?.minAmount)
      return

    signingRef.current = true
    setIsSigning(true)
    try {
      await exchange(amount)
    }
    finally {
      signingRef.current = false
      setIsSigning(false)
    }
  }

  // Native MainButton: "Buy" on the form, "Sign" in the confirm drawer.
  const isNativeButton = useMainButton(isDrawerOpened
    ? { text: t('exchange.button.sign'), onClick: handleSign, loading: isSigning }
    : { text: t('exchange.button.buy'), onClick: () => form.handleSubmit(handleSubmit)(), enabled: !!exchangeInfo })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className="h-full flex flex-col justify-between w-full"
      >
        <div className="space-y-2">
          <div className="relative w-full flex flex-col dark:bg-secondary/40 border dark:border-neutral-600 p-4 rounded-lg">
            <TokenAmountInput
              form={form}
              label={t('exchange.send')}
              balances={wallet.balances}
              token={AVAILABLE_TOKENS.USDT}
            />

            <div className="text-neutral-500 bg-background  border border-neutral-300 dark:text-neutral-400 dark:bg-neutral-800 dark:border-neutral-500 absolute bottom-[-30px] right-8 w-fit rounded-full p-2">
              <ArrowDown />
            </div>
          </div>

          <Receive
            balances={wallet.balances}
            token={AVAILABLE_TOKENS.TRX}
            receive={receive}
          />

          {exchangeInfoQuery.isError
            ? (
                <ErrorState
                  title={t('exchange.state.errorTitle')}
                  description={t('exchange.state.errorDescription')}
                  error={getErrorInfo(exchangeInfoQuery.error)}
                  actions={(
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => exchangeInfoQuery.refetch()}
                    >
                      {t('exchange.state.retry')}
                    </Button>
                  )}
                />
              )
            : (
                <div className="relative w-full flex flex-col justify-between gap-2 dark:bg-secondary/40 border p-4 rounded-lg">
                  <div className="w-full flex items-center gap-2">
                    <Check className="size-5 shrink-0 text-green-400" />
                    <span className="text-sm">{t('exchange.fee.trx')}</span>
                  </div>

                  <InfoRow label={t('exchange.state.rate')}>
                    {exchangeInfo
                      ? t('exchange.state.rateValue', { rate: exchangeInfo.rate.toFixed(4) })
                      : null}
                  </InfoRow>

                  <InfoRow label={t('exchange.fee.usdt')}>
                    {exchangeInfo
                      ? `${exchangeInfo.fee} ${AVAILABLE_TOKENS.USDT}`
                      : null}
                  </InfoRow>

                  <InfoRow label={t('exchange.state.minimum')}>
                    {exchangeInfo
                      ? `${exchangeInfo.minAmount} ${AVAILABLE_TOKENS.USDT}`
                      : null}
                  </InfoRow>

                  <Separator className="mt-2" />

                  <div className="w-full flex items-center justify-between">
                    <span className="text-lg">
                      {t('exchange.total')}
                      :
                    </span>
                    <span className="text-md">
                      {amount}
                      {' '}
                      {AVAILABLE_TOKENS.USDT}
                    </span>
                  </div>
                </div>
              )}
        </div>

        <div className="space-y-2">
          <Button
            className={cn('w-full dark:text-white bg-secondary/80 dark:border-neutral-500', isNativeButton && 'hidden')}
            variant="outline"
            type="submit"
            disabled={!exchangeInfo}
          >
            {t('exchange.button.buy')}
          </Button>
          {!exchangeInfo && (
            <p className="text-center text-sm text-muted-foreground" aria-live="polite">
              {exchangeInfoQuery.isError
                ? t('exchange.state.disabledError')
                : t('exchange.state.disabledLoading')}
            </p>
          )}
        </div>

        <TransactionDrawer
          handleSign={handleSign}
          onClose={() => setIsDrawerOpened(false)}
          isOpen={isDrawerOpened}
          values={{ amount: form.watch('amount') }}
          token={AVAILABLE_TOKENS.USDT}
          walletAddress={wallet.address}
          receive={receive}
          fee={exchangeInfo?.fee}
          isNativeSign={isNativeButton}
        />
      </form>
    </Form>
  )
}

function InfoRow({ label, children }: { label: string, children: React.ReactNode }) {
  return (
    <div className="w-full flex items-center justify-between gap-2">
      <span className="text-md">
        {label}
        :
      </span>
      <span className="text-md text-right">
        {children ?? <Skeleton className="h-5 w-20" />}
      </span>
    </div>
  )
}

function TokenAmountInput({
  form,
  label,
  balances,
  token,
}: {
  form: UseFormReturn<FormFields>
  label: string
  balances: Balances
  token: AVAILABLE_TOKENS
}) {
  const { t } = useTranslation()
  return (
    <FormField
      control={form.control}
      name="amount"
      render={({ field }) => (
        <FormItem>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{label}</span>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground">
                {t('exchange.balance')}
                :
                {' '}
                {balances[token]}
              </span>
              <div
                className="text-sm dark:text-white"
                role="button"
                onClick={() => {
                  form.setValue(
                    'amount',
                    balances[token as keyof typeof balances],
                    { shouldValidate: true, shouldDirty: true },
                  )
                }}
              >
                MAX
              </div>
            </div>
          </div>

          <FormControl>
            <div className="flex items-center relative">
              <h3 className="text-center text-2xl primary-gradient">{token}</h3>
              <ChevronRight className="text-muted-foreground" />
              <Input
                {...field}
                className="bg-transparent h-12 text-xl border-none"
                type="number"
                min="0"
                inputMode="decimal"
                pattern="[0-9]*"
                step="any"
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
            </div>
          </FormControl>
          <FormMessage tOptions={{ value: 10 }} />
        </FormItem>
      )}
    />
  )
}

function Receive({
  balances,
  token,
  receive,
}: {
  balances: Balances
  token: AVAILABLE_TOKENS
  receive: number
}) {
  const { t } = useTranslation()

  return (
    <div className="w-full flex flex-col space-y-4 border dark:bg-secondary/40 dark:border-neutral-600 p-4 pt-8 rounded-lg">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">{t('exchange.receive')}</span>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">
              {t('exchange.balance')}
              :
              {balances[token]}
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center relative space-x-1">
            <h3 className="text-center text-2xl primary-gradient">{token}</h3>
            <ChevronRight className="text-muted-foreground size-4" />
            <p className="pl-5 text-xl  truncate w-52">
              <FormattedNumber number={receive} />
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function TransactionDrawer({
  token,
  isOpen,
  onClose,
  values,
  walletAddress,
  handleSign,
  receive,
  fee,
  isNativeSign,
}: {
  token: string
  isOpen: boolean
  onClose: () => void
  values?: FormFields
  walletAddress: string
  handleSign: () => void
  receive: number
  fee?: number
  isNativeSign: boolean
}) {
  const { t } = useTranslation()

  return (
    <Drawer open={isOpen} onClose={onClose}>
      <DrawerContent className="px-6 h-fit">
        <DrawerHeader>
          <DrawerTitle className="text-2xl primary-gradient">
            {t('exchange.title')}
          </DrawerTitle>
        </DrawerHeader>

        <div className="flex flex-col items-center">
          <div className="flex flex-col items-center space-y-2">
            <h3 className="font-bold text-xl mt-2 space-x-2">
              <span>{values?.amount}</span>
              <span>{token}</span>
            </h3>
            <ArrowDown />
            <h3 className="flex items-center font-bold text-xl mt-2 space-x-2">
              <span>
                <FormattedNumber number={receive} />
              </span>
              <span>{AVAILABLE_TOKENS.TRX}</span>
            </h3>
            {fee !== undefined && (
              <p className="text-sm text-muted-foreground">
                {t('exchange.fee.usdt')}
                :
                {' '}
                {fee}
                {' '}
                {AVAILABLE_TOKENS.USDT}
              </p>
            )}
          </div>
          <div className="flex flex-col items-center mt-6">
            <ExchangeAlert
              title={t('exchange.wallet')}
              description={walletAddress}
            />
          </div>
        </div>

        <DrawerFooter className="space-y-2 mt-10">
          {!isNativeSign && (
            <ShinyButton text={t('exchange.button.sign')} onClick={handleSign} />
          )}
          <DrawerClose asChild>
            <Button variant="outline" onClick={onClose}>
              {t('exchange.button.reject')}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

const ExchangeAlert: React.FC<{ title: string, description: string }> = ({
  title,
  description,
}) => (
  <Alert>
    <Wallet2 className="h-4 w-4" />
    <AlertTitle>{title}</AlertTitle>
    <AlertDescription>{truncateString(description, 14)}</AlertDescription>
  </Alert>
)
