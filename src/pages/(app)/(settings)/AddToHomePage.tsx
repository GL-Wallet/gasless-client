import { useAddToHome } from '@/features/add-to-home'
import { ROUTES } from '@/shared/constants/routes'
import { navigateBack } from '@/shared/lib/motion'
import { setChromeColor, setChromeColors } from '@/shared/lib/telegram'
import homePhone from '@/shared/ui/illustration/hero/home-phone.webp'
import { StepActions } from '@/shared/ui/step-actions'
import { useTheme } from '@/shared/ui/theme-provider'
import { Text, Title } from '@telegram-apps/telegram-ui'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

const TOP = '#3fb0ff'
const BOTTOM = '#5cc0ff'

/**
 * "Open Gasless in one tap" (Walt full-screen promo, spec 012 round 1): our
 * phone art in the upper half on the welcome blue, a left-aligned 28 pt
 * title and lead, one white capsule that opens Telegram's own "Add to Home
 * Screen" dialog (SDK addToHomeScreen). Leaves by itself once added.
 */
export function AddToHomePage() {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { status, add } = useAddToHome()

  useEffect(() => {
    const frame = requestAnimationFrame(() => setChromeColor({ header: TOP, background: BOTTOM }))
    return () => {
      cancelAnimationFrame(frame)
      setChromeColors()
    }
  }, [theme])

  const leave = () => navigateBack(() => navigate(ROUTES.HOME, { replace: true }))

  useEffect(() => {
    if (status === 'added')
      leave()
  }, [status])

  return (
    <div className="flex flex-1 flex-col text-white">
      <div aria-hidden className="fixed inset-0 -z-[5] bg-[linear-gradient(180deg,#3fb0ff_0%,#2ea6ff_55%,#5cc0ff_100%)]" />
      <div className="flex flex-1 items-center justify-center pt-4">
        <img src={homePhone} alt="" aria-hidden draggable={false} decoding="sync" className="gl-float h-auto w-[min(72vw,300px)] select-none" />
      </div>
      <div className="flex flex-none flex-col gap-2 px-2">
        <Title level="1" weight="1" Component="h1">{t('addToHome.title', 'Open Gasless in one tap')}</Title>
        <Text weight="3" className="text-white/90">{t('addToHome.text', 'Open your wallet straight from your home screen, no chat needed.')}</Text>
      </div>
      <StepActions
        tone="white"
        className="[&>div]:max-w-none"
        primary={{ label: <span className="text-ds-accent">{t('addToHome.add', 'Add to Home Screen')}</span>, onClick: () => add() }}
        link={{ label: t('addToHome.notNow', 'Not now'), onClick: leave }}
      />
    </div>
  )
}
