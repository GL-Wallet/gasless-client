import type { PropsWithClassname } from '@/shared/types/react'
import { cn } from '@/shared/lib/utils'

import { Button } from '@/shared/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form'
import { Textarea } from '@/shared/ui/textarea'
import { ScanLine } from 'lucide-react'
import React from 'react'
import { useTranslation } from 'react-i18next'

import { useWalletImportForm } from '../model/useWalletImportForm'

const MemoizedFormMessage = React.memo(FormMessage)

export function WalletImportForm(props: PropsWithClassname) {
  const { isLoading, form, onSubmit, handleOpenQRScanner }
    = useWalletImportForm()

  const { t } = useTranslation()

  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        className={cn(
          'grow flex flex-col justify-between space-y-6',
          props.className,
        )}
      >
        <div className="space-y-6 overflow-y-auto">
          <FormField
            control={form.control}
            name="seedPhrase"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-md font-bold primary-gradient">
                  {t('wallet.setup.import.fieldLabel')}
                </FormLabel>
                <FormControl>
                  <div className="relative h-fit">
                    <Textarea
                      rows={5}
                      {...field}
                      className="text-lg word-break pr-12 bg-transparent"
                      value={field.value || ''}
                    />

                    <Button
                      onClick={(e) => {
                        e.preventDefault()
                        handleOpenQRScanner()
                      }}
                      className="absolute top-1 right-1"
                      variant="ghost"
                      size="icon"
                    >
                      <ScanLine />
                    </Button>
                  </div>
                </FormControl>
                <p className="text-sm text-muted-foreground">
                  {t('wallet.setup.import.hint')}
                </p>
                <MemoizedFormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex flex-col space-y-5">
          <Button type="submit" isLoading={isLoading} className="w-full">
            {t('wallet.setup.import.button.continue')}
          </Button>
        </div>
      </form>
    </Form>
  )
}
