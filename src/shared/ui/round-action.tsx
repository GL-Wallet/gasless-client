import type { InlineButtonsItemProps } from '@telegram-apps/telegram-ui/dist/components/Blocks/InlineButtons/components/InlineButtonsItem/InlineButtonsItem'
import type { ReactElement, ReactNode } from 'react'
import { Caption, InlineButtons } from '@telegram-apps/telegram-ui'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'

interface RoundActionProps {
  icon: ReactNode
  label: string
  onClick?: () => void
  disabled?: boolean
  /** m: 44 px circle, Caption label (asset detail). l: 28 px circle, 13 pt regular label 6 pt under it (Wallet tab, Walt home-target-owner). */
  size?: 'm' | 'l'
  className?: string
}

/**
 * Telegram Wallet-style round action on TGUI `InlineButtons.Item` (plain mode):
 * a filled accent circle with the label in the link colour below. TGUI gives
 * the tap feedback, the 60+ px target and the platform look; we add a light haptic.
 * White on the accent circle is an accepted contrast exception (icon only, Telegram's own colours).
 */
export function RoundAction({ icon, label, onClick, disabled, size = 'm', className }: RoundActionProps) {
  return (
    <InlineButtons.Item
      mode="plain"
      disabled={disabled}
      onClick={() => {
        hapticImpact('light')
        onClick?.()
      }}
      className={cn('!flex-none disabled:opacity-40', size === 'l' ? '!min-h-[50px] !w-24 !gap-1.5 !py-0' : '!w-[76px] !gap-1.5', className)}
    >
      <span aria-hidden className={cn('flex items-center justify-center rounded-full bg-ds-accent text-ds-on-accent [&_svg]:stroke-[2.4]', size === 'l' ? 'size-7 [&_svg]:size-[18px]' : 'size-11 [&_svg]:size-6')}>
        {icon}
      </span>
      <Caption level="1" weight={size === 'l' ? '3' : '2'} className="text-ds-link-strong">{label}</Caption>
    </InlineButtons.Item>
  )
}

/** Row of RoundActions (TGUI InlineButtons). */
export function RoundActions({ children, className }: { children: ReactElement[], className?: string }) {
  return (
    <InlineButtons mode="plain" className={cn('!justify-around !bg-transparent !p-0', className)}>
      {/* TGUI types the children as Item elements; RoundAction renders one. */}
      {children as ReactElement<InlineButtonsItemProps>[]}
    </InlineButtons>
  )
}
