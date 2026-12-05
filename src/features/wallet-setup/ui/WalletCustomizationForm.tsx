import { zodResolver } from '@hookform/resolvers/zod'
import { Caption } from '@telegram-apps/telegram-ui'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { z } from 'zod'
import ShinyButton from '@/shared/magicui/shiny-button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  TextField,
} from '@/shared/ui/form'

interface Props {
  onSubmit: (walletName: string) => void
  isLoading?: boolean
  defaultValues?: z.infer<typeof formSchema>
}

const formSchema = z.object({
  name: z.string().min(4, {
    message: 'wallet.setup.customize.error.name',
  }),
})

export function WalletCustomizationForm({
  isLoading,
  onSubmit,
  defaultValues = { name: '' },
}: Props) {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues,
  })

  const { t } = useTranslation()

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(values => onSubmit(values.name))}
        className="flex-1 w-full flex flex-col justify-between space-y-8"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col items-start">
              <FormLabel>
                <Caption level="1" weight="1" className="text-subhead primary-gradient">
                  {t('wallet.setup.customize.walletName')}
                </Caption>
              </FormLabel>
              <FormControl>
                <TextField
                  className="w-full"
                  placeholder={t('wallet.setup.customize.walletName')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <ShinyButton
          disabled={isLoading}
          animate={false}
          text={t('wallet.setup.customize.button')}
          className="w-full"
          type="submit"
        />
      </form>
    </Form>
  )
}
