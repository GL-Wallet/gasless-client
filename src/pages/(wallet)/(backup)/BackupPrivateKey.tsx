import type { ClipboardEvent, MouseEvent } from 'react'
import { Caption, Headline, Tappable, Text, Button as TgButton } from '@telegram-apps/telegram-ui'
import { Eye, EyeOff } from 'lucide-react'

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { getPrivateKey, getPrivateKeyAsync } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'

const block = (e: ClipboardEvent | MouseEvent) => e.preventDefault()

/**
 * Same rules as the seed phrase: no clipboard copy (other apps can read the
 * clipboard), and the key is not in the DOM until the user taps reveal.
 */
export function BackupPrivateKey() {
  const [isRevealed, setIsRevealed] = useState(false)
  // The Tron kernel loads on demand (kernel/tron/lazy): the key needs it, so the
  // reveal path loads it first and keeps the result in state.
  const [privateKey, setPrivateKey] = useState<string | null>(() => getPrivateKey())
  const { t } = useTranslation()

  useEffect(() => {
    if (!isRevealed || privateKey)
      return
    let alive = true
    void getPrivateKeyAsync().then(key => alive && setPrivateKey(key), () => {})
    return () => {
      alive = false
    }
  }, [isRevealed, privateKey])

  // A revealed secret never outlives the screen: the key hides again as soon as
  // the app goes to the background, exactly as the recovery phrase does.
  useEffect(() => {
    if (!isRevealed)
      return
    const onVisibility = () => {
      if (document.visibilityState === 'hidden')
        setIsRevealed(false)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [isRevealed])

  return (
    <div className="flex-1 flex flex-col justify-between">
      <div className="grow flex flex-col justify-center">
        {isRevealed
          ? (
              <div className="flex flex-col items-center space-y-3">
                <div
                  data-ph-mask
                  className="walt-card flex min-h-32 w-full items-center justify-center p-4"
                  onCopy={block}
                  onCut={block}
                  onContextMenu={block}
                >
                  <Text className="w-64 select-none break-all">{privateKey}</Text>
                </div>
                <TgButton mode="plain" size="s" before={<EyeOff className="size-4" aria-hidden />} onClick={() => setIsRevealed(false)}>
                  {t('setting.backup.privateKey.hide')}
                </TgButton>
              </div>
            )
          : (
              <Tappable
                Component="button"
                type="button"
                onClick={() => setIsRevealed(true)}
                className="walt-card flex min-h-32 w-full flex-col items-center justify-center gap-2 p-6 text-center"
              >
                <Eye className="size-8 text-ds-text-secondary" aria-hidden />
                <Headline weight="2">{t('setting.backup.privateKey.reveal')}</Headline>
                <Caption className="!text-ds-text-secondary">{t('setting.backup.privateKey.warning')}</Caption>
              </Tappable>
            )}
      </div>

      <div className="w-full space-y-2">
        <TgButton mode="bezeled" size="l" stretched onClick={() => navigate(ROUTES.HOME)}>
          {t('setting.backup.button')}
        </TgButton>
      </div>
    </div>
  )
}
