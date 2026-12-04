import { getPrivateKey } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'

import { Button } from '@/shared/ui/button'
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
                <div
                  data-ph-mask
                  className="flex items-center justify-center bg-secondary/20 rounded-md p-4 min-h-32 w-full border"
                >
                  <p className="w-64 break-all text-md select-none">{privateKey}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRevealed(false)}
                  className="flex items-center gap-1 text-xs text-muted-foreground"
                >
                  <EyeOff className="size-3.5" />
                  {t('setting.backup.privateKey.hide')}
                </button>
              </div>
            )
          : (
              <button
                type="button"
                onClick={() => setIsRevealed(true)}
                className="w-full min-h-32 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-secondary/40 p-6 text-center"
              >
                <Eye className="size-8" />
                <span className="text-sm font-medium">
                  {t('setting.backup.privateKey.reveal')}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t('setting.backup.privateKey.warning')}
                </span>
              </button>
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
