import type { ReactNode } from 'react'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { m } from 'motion/react'
import * as React from 'react'
import { SPRING } from '../lib/motion'

interface RoundActionProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onAnimationStart' | 'onDrag' | 'onDragStart' | 'onDragEnd'> {
  icon: ReactNode
  label: string
}

/**
 * Telegram Wallet-style round action: 44 px filled accent circle, 13 px label in
 * an AA accent colour below; the whole 76 x 66 px column is the tap target.
 * Press scales to 0.92 with a light haptic; keyboard focus shows a ring.
 * Forwards its ref, so it can be a Drawer/Modal trigger (asChild).
 * White on the accent circle is an accepted contrast exception (icon only, Telegram's own colours).
 */
export const RoundAction = React.forwardRef<HTMLButtonElement, RoundActionProps>(
  ({ icon, label, className, onPointerDown, ...props }, ref) => (
    <m.button
      ref={ref}
      type="button"
      whileTap={{ scale: 0.95 }}
      transition={SPRING.press}
      onPointerDown={(e) => {
        hapticImpact('light')
        onPointerDown?.(e)
      }}
      className={cn(
        'flex min-h-[66px] w-[76px] select-none flex-col items-center gap-1.5 rounded-xl outline-none disabled:opacity-40',
        'focus-visible:ring-2 focus-visible:ring-ds-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ds-bg',
        className,
      )}
      {...props}
    >
      <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-ds-accent text-ds-on-accent [&_svg]:size-6 [&_svg]:stroke-[2.4]">
        {icon}
      </span>
      <span className="text-[13px] font-medium leading-4 text-ds-link-strong">{label}</span>
    </m.button>
  ),
)
RoundAction.displayName = 'RoundAction'
