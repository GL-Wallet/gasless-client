/**
 * /__visual: dev-only sticker gallery for docs/specs/011-visual-direction.md.
 *
 * Owner decision 2026-12-04: illustrations are Telegram animated emoji
 * (self-hosted copies, see docs/design/ASSETS.md). Each sticker sits alone on
 * the plain Telegram background, centred, 120 pt (160 pt on hero moments), in the image slot of a TGUI Placeholder, and
 * plays once then loops gently. Screens are not wired yet: the owner approves
 * the set first.
 *
 * Mounted by App.tsx only when import.meta.env.DEV, outside the startup loaders,
 * so production builds drop it.
 */
import type { StickerName } from '@/shared/ui/illustrations'
import { getTguiPlatform } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR, STICKER_SIZE } from '@/shared/ui/illustrations'
import { ThemeProvider, useTheme } from '@/shared/ui/theme-provider'
import { AppRoot, Placeholder } from '@telegram-apps/telegram-ui'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'

const MOMENTS: { moment: keyof typeof STICKER_FOR, label: string, hero?: boolean }[] = [
  { moment: 'welcome', label: 'Welcome', hero: true },
  { moment: 'passcodeIntro', label: 'Passcode intro' },
  { moment: 'passcode', label: 'Passcode' },
  { moment: 'faceId', label: 'Face ID' },
  { moment: 'addToHome', label: 'Add to Home Screen', hero: true },
  { moment: 'success', label: 'Success' },
  { moment: 'sent', label: 'Sent' },
  { moment: 'error', label: 'Error (load or network only)' },
  { moment: 'empty', label: 'Empty' },
  { moment: 'connect', label: 'Connect a wallet' },
  { moment: 'rewards', label: 'Rewards' },
  { moment: 'payroll', label: 'Payroll' },
  { moment: 'request', label: 'Request' },
  { moment: 'giftLink', label: 'Gift / check link' },
]

export function VisualShowcasePage() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation}>
          <Gallery />
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  )
}

function Gallery() {
  const { theme } = useTheme()
  return (
    <AppRoot appearance={theme} platform={getTguiPlatform()} className="flex min-w-0 flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[440px] flex-col gap-2 bg-ds-plain-bg pb-10">
        {MOMENTS.map(({ moment, label, hero }) => {
          const name: StickerName = STICKER_FOR[moment]
          return (
            <section key={moment} data-shot={moment}>
              <Placeholder header={label} description={`${name}, ${hero ? STICKER_SIZE.hero : STICKER_SIZE.default} pt`}>
                <Sticker name={name} size={hero ? STICKER_SIZE.hero : STICKER_SIZE.default} />
              </Placeholder>
            </section>
          )
        })}
        <p className="px-4 text-[13px] leading-[18px] text-ds-text-secondary">Stickers: Telegram animated emoji (artwork © Telegram).</p>
      </div>
    </AppRoot>
  )
}
