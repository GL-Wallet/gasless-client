import { FLAGS } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { cn } from '@/shared/lib/utils'
import { useQuery } from '@tanstack/react-query'
import { Gift } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { socialApi } from '../model/api'

/** Home: "Alice wants to send you USDT. Turn on find-by-username." */
export function IncomingInvitesBanner({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { data } = useQuery({
    queryKey: ['social-incoming-invites'],
    queryFn: socialApi.getIncomingInvites,
    enabled: FLAGS.sendToUsername,
    retry: false,
    staleTime: 5 * 60_000,
  })

  if (!FLAGS.sendToUsername || !data?.length)
    return null

  const names = data.map(i => i.inviterName).filter(Boolean)
  return (
    <button
      type="button"
      className={cn('w-full flex gap-3 items-start rounded-lg border bg-secondary/40 p-3 text-left', className)}
      onClick={() => navigate(ROUTES.APP_SETTINGS)}
      data-testid="incoming-invites"
    >
      <Gift className="size-5 shrink-0" />
      <span className="text-sm">
        {names.length
          ? t('social.invites.from', '{{names}} wants to send you USDT.', { names: names.slice(0, 2).join(', ') })
          : t('social.invites.someone', 'A friend wants to send you USDT.')}
        {' '}
        <span className="text-blue-500">{t('social.invites.cta', 'Turn on “Find me by username”')}</span>
      </span>
    </button>
  )
}
