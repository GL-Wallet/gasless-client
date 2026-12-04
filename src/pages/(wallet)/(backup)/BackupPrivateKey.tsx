import { getPrivateKey } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'

import { Button } from '@/shared/ui/button'
import { Caption, Headline, Tappable, Text, Button as TgButton } from '@telegram-apps/telegram-ui'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/**
 * Same rules as the seed phrase: no clipboard copy (other apps can read the
 * clipboard), and the key is not in the DOM until the user taps reveal.
 */
export function BackupPrivateKey() {
  const [isRevealed, setIsRevealed] = useState(false)
  const { t } = useTranslation()
  const privateKey = isRevealed ? getPrivateKey() : null

  return (
    <div className="flex-1 flex flex-col justify-between">
      <div className="grow flex flex-col justify-center">
        {isRevealed
          ? (
              <div className="flex flex-col items-center space-y-3">
                <div data-ph-mask className="walt-card flex min-h-32 w-full items-center justify-center p-4">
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
        <Button
          variant="outline"
          className="w-full"
          onClick={() => navigate(ROUTES.HOME)}
        >
          {t('setting.backup.button')}
        </Button>
      </div>
    </div>
  )
}
