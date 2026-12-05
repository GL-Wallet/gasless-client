import { useQuery } from '@tanstack/react-query'
import { Banner, Button } from '@telegram-apps/telegram-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SHIPPED } from '@/shared/config/features'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { socialApi } from '../model/api'
import { Illustration } from './kit/Illustration'
import './social.css'

const DISMISSED_KEY = 'gasless:invites-dismissed'

/**
 * Home: "Alice wants to send you USDT" when someone invited this user by
 * @username and they are not findable yet. One action: turn it on.
 */
export function IncomingInvitesBanner() {
  const { t } = useTranslation()
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISSED_KEY) === '1')
  const invites = useQuery({
    queryKey: ['social-incoming-invites'],
    queryFn: socialApi.getIncomingInvites,
    enabled: SHIPPED.sendToUsername && !dismissed,
    retry: false,
    staleTime: 5 * 60_000,
  })
  const me = useQuery({
    queryKey: ['social-directory-me'],
    queryFn: socialApi.getDirectoryMe,
    enabled: SHIPPED.sendToUsername && !dismissed && !!invites.data?.length,
    retry: false,
  })

  if (!SHIPPED.sendToUsername || dismissed || !invites.data?.length || me.data?.findable !== false)
    return null

  const names = [...new Set(invites.data.map(i => i.inviterName).filter((n): n is string => !!n))]
  const title = names.length === 0
    ? t('social.invites.someone', 'A friend tried to pay you by @username')
    : names.length === 1
      ? t('social.invites.one', { defaultValue: '{{name}} tried to pay you by @username', name: names[0] })
      : t('social.invites.many', { defaultValue: '{{name}} and {{count}} more tried to pay you by @username', name: names[0], count: names.length - 1 })

  return (
    <Banner
      type="section"
      className="social-ink !rounded-card !bg-ds-surface"
      data-testid="incoming-invites"
      before={<Illustration name="username" size={64} />}
      header={title}
      description={t('social.invites.text', 'Turn on “Find me by username” so they can pay you without your address.')}
      onCloseIcon={() => {
        sessionStorage.setItem(DISMISSED_KEY, '1')
        setDismissed(true)
      }}
    >
      <Button mode="bezeled" size="s" className="min-h-11" onClick={() => navigateForward(ROUTES.FIND_BY_USERNAME)}>
        {t('social.invites.cta', 'Turn it on')}
      </Button>
    </Banner>
  )
}
