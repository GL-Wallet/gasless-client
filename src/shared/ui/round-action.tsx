import type { InlineButtonsItemProps } from '@telegram-apps/telegram-ui/dist/components/Blocks/InlineButtons/components/InlineButtonsItem/InlineButtonsItem'
import type { ReactElement, ReactNode } from 'react'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Caption, InlineButtons, Subheadline } from '@telegram-apps/telegram-ui'

interface RoundActionProps {
  icon: ReactNode
  label: string
  onClick?: () => void
  disabled?: boolean
  /** m: 44 px circle, Caption label (asset detail). l: 40 px circle, regular Subheadline label (Wallet tab, Walt). */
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
  const Label = size === 'l' ? Subheadline : Caption
  return (
    <InlineButtons.Item
      mode="plain"
      disabled={disabled}
      onClick={() => {
        hapticImpact('light')
        onClick?.()
      }}
      className={cn('!flex-none disabled:opacity-40', size === 'l' ? '!min-h-[72px] !w-24 !gap-1.5' : '!w-[76px] !gap-1.5', className)}
    >
      <span aria-hidden className={cn('flex items-center justify-center rounded-full bg-ds-accent text-ds-on-accent [&_svg]:stroke-[2.4]', size === 'l' ? 'size-10 [&_svg]:size-6' : 'size-11 [&_svg]:size-6')}>
        {icon}
      </span>
      <Label weight={size === 'l' ? '3' : '2'} className="text-ds-link-strong">{label}</Label>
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
