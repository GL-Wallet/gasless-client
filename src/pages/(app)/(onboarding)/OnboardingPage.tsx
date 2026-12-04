import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { useWalletSetupActions } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { Button } from '@/shared/ui/button'
import { Fuel, KeyRound, Wallet } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

const POINTS = [
  { key: 'ownAddress', Icon: Wallet },
  { key: 'noTrx', Icon: Fuel },
  { key: 'import', Icon: KeyRound },
] as const

/** One value screen: the promise, a fee example, Create / Import. */
export function OnboardingPage() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const updateAppSettings = useAppSettingsStore(store => store.updateSettings)
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()

  useEffect(() => {
    track('onboarding_viewed', { step: 'value' })
  }, [])

  const finish = () => updateAppSettings({ isNewest: false })

  const onCreate = () => {
    finish()
    void handleCreate()
  }

  const onImport = () => {
    finish()
    void handleImport()
  }

  // Spec 007: use your own wallet (TronLink, WalletConnect...). Outside
  // Telegram this is the only way in: no mnemonic is ever stored on the web.
  const telegram = isTelegramRuntime()
  const onConnect = () => {
    finish()
    navigate(`${ROUTES.CONNECT_WALLET}?entry=onboarding`)
  }

  // Someone who already has a wallet only needs to get past this screen.
  const onContinue = () => {
    finish()
    navigate(ROUTES.HOME)
  }

  return (
    <div className="flex-1 flex flex-col justify-between pt-4">
      <div className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold leading-tight primary-gradient">
            {t('onBoarding.value.title')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {/* The web version never holds a recovery phrase (spec 007). */}
            {telegram ? t('onBoarding.value.description') : t('ownWallet.web.description')}
          </p>
        </div>

        <ul className="space-y-3">
          {POINTS.map(({ key, Icon }) => (
            <li key={key} className="flex items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                <Icon className="size-4" />
              </span>
              <div>
                <p className="font-medium">
                  {t(!telegram && key === 'import' ? 'ownWallet.web.connectPoint.title' : `onBoarding.value.points.${key}.title`)}
                </p>
                <p className="text-[13px] leading-snug text-muted-foreground">
                  {t(!telegram && key === 'import' ? 'ownWallet.web.connectPoint.description' : `onBoarding.value.points.${key}.description`)}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <dl className="grid grid-cols-3 gap-2 rounded-lg border bg-card/40 p-3 text-sm">
          {[
            ['send', '100 USDT'],
            ['fee', t('onBoarding.value.example.feeValue')],
            ['from', t('onBoarding.value.example.fromValue')],
          ].map(([key, value]) => (
            <div key={key} className="space-y-0.5">
              <dt className="text-xs text-muted-foreground">
                {t(`onBoarding.value.example.${key}`)}
              </dt>
              <dd className="font-medium leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-1 pt-4">
        {wallet
          ? (
              <Button className="w-full" onClick={onContinue}>
                {t('onBoarding.value.button.continue')}
              </Button>
            )
          : telegram
            ? (
                <>
                  <Button className="w-full" onClick={onCreate} disabled={isBusy}>
                    {t('onBoarding.value.button.create')}
                  </Button>
                  <Button
                    className="w-full"
                    variant="ghost"
                    onClick={onImport}
                    disabled={isBusy}
                  >
                    {t('onBoarding.value.button.import')}
                  </Button>
                  <Button
                    className="w-full"
                    variant="ghost"
                    onClick={onConnect}
                    disabled={isBusy}
                    data-testid="onboarding-connect"
                  >
                    {t('ownWallet.entry.connect', { defaultValue: 'Connect your wallet (TronLink, WalletConnect)' })}
                  </Button>
                </>
              )
            : (
                <Button className="w-full" onClick={onConnect} data-testid="onboarding-connect">
                  {t('ownWallet.entry.connectPrimary', { defaultValue: 'Connect your wallet' })}
                </Button>
              )}
      </div>
    </div>
  )
}
