import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Button, Subheadline } from '@telegram-apps/telegram-ui'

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
 * under it, and a 15 pt hint line 16 pt under the buttons. Sits at the bottom
 * of the page column (`mt-auto`), above the safe area MainLayout keeps.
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
  /** 'white': white capsule with a dark label, for the blue welcome hero. */
  tone?: 'filled' | 'white'
  /** Walt ref-29: a full-width 50 pt CTA (16 pt insets) instead of the 296 pt capsule. */
  wide?: boolean
  className?: string
}) {
  const press = (a: StepAction) => () => {
    if (!a.disabled && !a.loading)
      a.onClick()
  }
  return (
    // -mb-2: the stack ends 16 pt above the safe area (MainLayout keeps 24).
    <div className={cn('-mb-2 mt-auto flex w-full flex-none flex-col items-center pt-6', className)}>
      <div className={cn('flex w-full flex-col gap-2', !wide && 'max-w-[var(--gl-pill-width)]')}>
        {primary && (
          <Button
            mode={tone === 'white' ? 'white' : 'filled'}
            size="l"
            stretched
            loading={primary.loading}
            aria-disabled={primary.disabled || undefined}
            className={cn('gl-pill', tone === 'white' ? 'gl-pill--white' : 'gl-pill--filled', wide && 'walt-pill--wide', primary.disabled && 'gl-pill--off')}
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
            className={cn('gl-pill gl-pill--tinted', secondary.disabled && 'gl-pill--off')}
            onClick={press(secondary)}
          >
            {secondary.label}
          </Button>
        )}
        {link && (
          <Button
            mode="plain"
            size="l"
            stretched
            aria-disabled={link.disabled || undefined}
            className={cn('gl-pill', tone === 'white' && '!text-white', link.disabled && 'gl-pill--off')}
            onClick={press(link)}
          >
            {link.label}
          </Button>
        )}
      </div>
      {hint && (
        <Subheadline level="2" Component="p" className={cn('mt-4 max-w-[280px] text-balance text-center', tone === 'white' ? 'text-white/75' : 'text-ds-text-secondary')}>
          {hint}
        </Subheadline>
      )}
    </div>
  )
}
