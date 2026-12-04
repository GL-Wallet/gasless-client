import type { LucideIcon } from 'lucide-react'
import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { Button } from '@/shared/ui/button'
import { Coins, Gift, Zap } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

const features: { key: 'second' | 'third' | 'fourth', Icon: LucideIcon, tile: string }[] = [
  { key: 'second', Icon: Zap, tile: 'bg-[#ff9500]' },
  { key: 'third', Icon: Coins, tile: 'bg-[#34c759]' },
  { key: 'fourth', Icon: Gift, tile: 'bg-[#5856d6]' },
]

/** Strip the leading emoji the story texts carry. */
function plain(text: string) {
  return text.replace(/^\P{L}+/u, '')
}

/**
 * One screen instead of five auto-advancing stories (spec 005 prototype):
 * the promise, three reasons, one primary action. Same keys and the same
 * continue logic as the last story had.
 */
export function OnboardingPage() {
  const wallet = useWallet()
  const updateAppSettings = useAppSettingsStore(store => store.updateSettings)
  const { t } = useTranslation()

  const handleContinue = () => {
    navigate(wallet ? ROUTES.HOME : ROUTES.WALLET_SETUP)
    updateAppSettings({ isNewest: false })
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex grow flex-col justify-center">
        <h1 className="text-title1 text-ds-text">{t('onBoarding.story.first.title')}</h1>
        <p className="mt-2 text-body text-ds-text-secondary">
          {t('onBoarding.tagline', 'A TRON wallet for USDT, right inside Telegram.')}
        </p>

        <ul className="mt-8 space-y-5">
          {features.map(({ key, Icon, tile }) => (
            <li key={key} className="flex gap-4">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-white ${tile}`}>
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-headline text-ds-text">{t(`onBoarding.story.${key}.title`)}</span>
                <span className="mt-0.5 block text-subhead text-ds-text-secondary">
                  {plain(t(`onBoarding.story.${key}.description`))}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Button variant="primary" size="lg" className="w-full" onClick={handleContinue}>
        {t('onBoarding.story.fifth.button')}
      </Button>
    </div>
  )
}
