import { useAddToHome } from '@/features/add-to-home'
import { ROUTES } from '@/shared/constants/routes'
import { navigateBack, useReducedMotion } from '@/shared/lib/motion'
import { setChromeColor, setChromeColors } from '@/shared/lib/telegram'
import { HeroBackdrop, HomeScreenArt } from '@/shared/ui/illustration'
import { StepActions } from '@/shared/ui/step-actions'
import { useTheme } from '@/shared/ui/theme-provider'
import { Text, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/** Keep in step with HeroBackdrop's 'promo' gradient (Telegram chrome). */
const TOP = '#2f8ff0'
const BOTTOM = '#6cc0fa'

const EASE = [0.32, 0.72, 0, 1] as const

/**
 * "Open Gasless in one tap" (Walt full-screen promo, spec 012 round 2):
 * a stylised home screen with Gasless in the dock filling the upper part on
 * the welcome sky (gradient and a soft glow behind the art), a left-aligned
 * 28 pt title and lead, one white capsule that opens Telegram's own "Add to
 * Home Screen" dialog (SDK addToHomeScreen) and a "Not now" text button.
 * Shown once per device, from "Done" after the first successful transfer;
 * Settings keeps its banner. Leaves by itself once added. Enter: the art
 * rises 24 pt and fades in (350 ms), then the text.
 */
export function AddToHomePage() {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const { status, add } = useAddToHome()
  const reduced = useReducedMotion()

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

  const rise = (delay: number) => reduced
    ? {}
    : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.35, ease: EASE } }

  return (
    <div className="flex flex-1 flex-col text-ds-on-hero">
      <HeroBackdrop glowTop="30%" glowSize={280} />
      <m.div
        {...rise(0)} // Runs up under the top edge, so the phone is cut by the screen like in Walt.
        className="-mt-12 flex min-h-0 flex-1 justify-center"
      >
        <HomeScreenArt />
      </m.div>
      {/* 64 pt under the art, the copy 16 pt over the capsule (Walt: text at ~77% of the height). */}
      <m.div {...rise(0.12)} className="mt-16 flex flex-none flex-col gap-2 px-2">
        <Title level="1" weight="1" Component="h1">{t('addToHome.title', 'Open Gasless in one tap')}</Title>
        <Text weight="3" className="text-ds-on-hero/90">{t('addToHome.text', 'Open your wallet straight from your home screen, no chat needed.')}</Text>
      </m.div>
      <StepActions
        tone="white"
        className="!pt-4"
        // Walt: a white capsule with the label in the accent blue.
        primary={{ label: <span className="text-ds-accent">{t('addToHome.add', 'Add to Home Screen')}</span>, onClick: () => add() }}
        link={{ label: t('addToHome.notNow', 'Not now'), onClick: leave }}
      />
    </div>
  )
}
