import { useWallet } from '@/entities/wallet'
import { requestWriteAccess } from '@/shared/lib/telegram'
import { Switch } from '@/shared/ui/switch'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { AtSign } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { socialApi } from '../model/api'

/** Settings: opt in to "find me by @username" (VITE_FF_SEND_TO_USERNAME). Off by default. */
export function FindableToggle() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const qc = useQueryClient()

  const me = useQuery({
    queryKey: ['social-directory-me'],
    queryFn: socialApi.getDirectoryMe,
    retry: false,
  })

  const update = useMutation({
    mutationFn: async (findable: boolean) => {
      // Lookups are verified against Telegram (getChat), which only works once
      // the user has allowed the bot to message them.
      if (findable)
        await requestWriteAccess().catch(() => false)
      return socialApi.setDirectory(findable ? { findable, address: wallet.address } : { findable })
    },
    onSuccess: data => qc.setQueryData(['social-directory-me'], data),
    onError: (error) => {
      const noUsername = isAxiosError(error) && error.response?.status === 400
      toast.error(noUsername
        ? t('social.findable.noUsername', 'Set a Telegram username first (Telegram Settings → Username)')
        : t('social.findable.failed', 'Could not update. Try again.'))
    },
  })

  const findable = me.data?.findable ?? false
  const pointsElsewhere = findable && me.data?.address && me.data.address !== wallet.address

  return (
    <div className="rounded-lg border p-4 space-y-2" data-testid="findable-toggle">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AtSign className="size-5" />
          <span className="font-medium">{t('social.findable.title', 'Find me by username')}</span>
        </div>
        <Switch
          checked={findable}
          disabled={me.isLoading || update.isPending}
          onCheckedChange={checked => update.mutate(checked)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {t('social.findable.description', 'People who know your @username can send to this wallet without asking for the address. Anyone who knows your username can see this address. Off by default.')}
      </p>
      {pointsElsewhere && (
        <button type="button" className="text-xs text-blue-500" onClick={() => update.mutate(true)}>
          {t('social.findable.useThisWallet', 'Your username points to another wallet. Use this one')}
        </button>
      )}
    </div>
  )
}
