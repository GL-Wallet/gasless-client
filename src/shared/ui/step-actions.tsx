import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Button, Caption } from '@telegram-apps/telegram-ui'

export interface StepAction {
  label: ReactNode
  onClick: () => void
  loading?: boolean
  /**
   * Shown at 40% and ignores taps. Not the HTML `disabled`: TGUI paints a
   * disabled button as a grey slab, which reads as broken (Walt never does).
   */
  disabled?: boolean
}

/**
 * Bottom actions of an onboarding step (Walt pattern, spec 012 round 1):
 * a 48 pt capsule, 296 pt wide and centred, an optional tinted capsule 8 pt
 * under it, an optional text button right under the capsules, and a 13 pt
 * hint line in the hint colour 10-12 pt under the last button (Walt keeps
 * its legal and recovery lines glued to the CTA). Sits at the bottom of the
 * page column (`mt-auto`), 16 pt above the safe area.
 *
 * Used instead of Telegram's MainButton on intro-type steps, where a full-width
 * slab glued to the screen edge looks unlike Telegram's own onboarding. Form
 * steps (import, word check) keep the MainButton above the keyboard.
 */
export function StepActions({ primary, secondary, link, hint, tone = 'filled', wide, className }: {
  primary?: StepAction
  /** Tinted capsule ("Maybe later"). */
  secondary?: StepAction
  /** Text button under the capsules ("I already have a wallet"). */
  link?: StepAction
  hint?: ReactNode
  /**
   * 'white': white capsule with a dark label, for the blue welcome hero.
   * 'hero': the welcome (GLASS H): full-width 56 pt white pill, a translucent
   * darker pill with a white 15% rim, a 15 pt link, terms at white 70%.
   */
  tone?: 'filled' | 'white' | 'hero'
  /** Walt ref-29: a full-width 50 pt CTA (16 pt insets) instead of the 296 pt capsule. */
  wide?: boolean
  className?: string
}) {
  const hero = tone === 'hero'
  const white = tone === 'white' || hero
  const press = (a: StepAction) => () => {
    if (!a.disabled && !a.loading)
      a.onClick()
  }
  return (
    // -mb-2: the stack ends 16 pt above the safe area (MainLayout keeps 24).
    <div className={cn('-mb-2 mt-auto flex w-full flex-none flex-col items-center pt-6', hero && 'gl-hero-actions', className)}>
      <div className={cn('flex w-full flex-col', hero ? 'gap-3' : 'gap-2', !wide && !hero && 'max-w-[var(--gl-pill-width)]')}>
        {primary && (
          <Button
            mode={white ? 'white' : 'filled'}
            size="l"
            stretched
            loading={primary.loading}
            aria-disabled={primary.disabled || undefined}
            className={cn('gl-pill', white ? 'gl-pill--white' : 'gl-pill--filled', wide && 'walt-pill--wide', primary.disabled && 'gl-pill--off')}
            onClick={press(primary)}
          >
            {primary.label}
          </Button>
        )}
        {secondary && (
          <Button
            mode="bezeled"
            size="l"
            stretched
            loading={secondary.loading}
            aria-disabled={secondary.disabled || undefined}
            className={cn('gl-pill', hero ? 'gl-pill--hero-glass' : 'gl-pill--tinted', secondary.disabled && 'gl-pill--off')}
            onClick={press(secondary)}
          >
            {secondary.label}
          </Button>
        )}
        {link && (
          <Button
            mode="plain"
            size="m"
            stretched
            aria-disabled={link.disabled || undefined}
            className={cn('gl-pill', hero ? 'gl-hero-link' : tone === 'white' && '!text-ds-on-hero/80', link.disabled && 'gl-pill--off')}
            onClick={press(link)}
          >
            {link.label}
          </Button>
        )}
      </div>
      {hint && (
        <Caption level="1" Component="p" className={cn('max-w-[264px] text-balance text-center', link ? 'mt-3' : 'mt-2.5', hero ? 'gl-hero-hint max-w-[300px]' : tone === 'white' ? 'text-ds-on-hero/75' : 'text-ds-text-secondary')}>
          {hint}
        </Caption>
      )}
    </div>
  )
}
