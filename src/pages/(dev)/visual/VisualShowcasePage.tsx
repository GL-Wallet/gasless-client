/**
 * /__visual: dev-only sticker gallery for openspec/specs/design-system/spec.md.
 *
 * Owner decision 2026-12-04: illustrations are Telegram animated emoji
 * (self-hosted copies, see docs/design/system/ASSETS.md). One section per moment in
 * STICKER_FOR (docs/design/system/STICKERS.md). Each sticker sits alone on the plain
 * Telegram background, centred, 120 pt (160 pt on hero moments), in the image
 * slot of a TGUI Placeholder, and plays once then loops gently. Screens are not
 * wired yet: the owner approves the set first.
 *
 * Mounted by App.tsx only when import.meta.env.DEV, outside the startup loaders,
 * so production builds drop it.
 */
import type { StickerName } from '@/shared/ui/illustrations'
import { AppRoot, Placeholder } from '@telegram-apps/telegram-ui'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { getTguiPlatform } from '@/shared/lib/telegram'
import { Sticker, STICKER_FOR, STICKER_SIZE } from '@/shared/ui/illustrations'
import { ThemeProvider, useTheme } from '@/shared/ui/theme-provider'
import { FormKitGallery } from './FormKitGallery'

type Moment = keyof typeof STICKER_FOR

/** Every moment in STICKER_FOR, in registry order (grouped by flow). */
const MOMENTS = Object.keys(STICKER_FOR) as Moment[]

/** Hero moments get the 160 pt size. */
const HERO = new Set<Moment>(['welcome', 'addToHome', 'walletReady'])

export function VisualShowcasePage() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="never">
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
      {window.location.search.includes('forms')
        ? <div className="mx-auto w-full max-w-[440px] bg-ds-bg"><FormKitGallery /></div>
        : (
            <div className="mx-auto flex w-full max-w-[440px] flex-col gap-2 bg-ds-plain-bg pb-10">
              {MOMENTS.map((moment) => {
                const name: StickerName = STICKER_FOR[moment]
                const hero = HERO.has(moment)
                return (
                  <section key={moment} data-shot={moment}>
                    <Placeholder header={moment} description={`${name}, ${hero ? STICKER_SIZE.hero : STICKER_SIZE.default} pt`}>
                      <Sticker name={name} size={hero ? STICKER_SIZE.hero : STICKER_SIZE.default} />
                    </Placeholder>
                  </section>
                )
              })}
              <p className="px-4 text-[13px] leading-[18px] text-ds-text-secondary">Stickers: Telegram animated emoji (artwork © Telegram).</p>
            </div>
          )}
    </AppRoot>
  )
}
