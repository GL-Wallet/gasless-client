import type { ButtonProps } from '@telegram-apps/telegram-ui'
import type { ReactNode } from 'react'
import { Button, IconButton } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'

/**
 * Walt in-page CTA: height 50, a full pill, 17 semibold. `tone="accent"` fills with the
 * button colour; `tone="white"` is the white pill used on coloured hero backgrounds.
 */
export function ActionPill({ tone = 'accent', className, stretched = true, ...props }: Omit<ButtonProps, 'mode' | 'size'> & {
  tone?: 'accent' | 'white'
}) {
  return (
    <Button
      {...props}
      size="l"
      mode={tone === 'white' ? 'white' : 'filled'}
      stretched={stretched}
      className={cn('walt-pill', tone === 'white' && 'walt-pill--white', className)}
    />
  )
}

/** The 50 pt round icon button next to a CTA (copy, QR). `glass` is for hero backgrounds. */
export function ActionRound({ label, children, glass, onClick, className }: {
  /** Accessible name (the button has no text). */
  label: string
  children: ReactNode
  glass?: boolean
  onClick?: () => void
  className?: string
}) {
  return (
    <IconButton
      aria-label={label}
      mode="bezeled"
      size="l"
      onClick={onClick}
      className={cn('walt-round !flex !items-center !justify-center', glass && 'walt-round--glass', className)}
    >
      {children}
    </IconButton>
  )
}
