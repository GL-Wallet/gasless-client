import type { ReactNode } from 'react'
import { haptic } from '@/shared/lib/telegram-haptics'
import { cn } from '@/shared/lib/utils'
import { Caption } from '@telegram-apps/telegram-ui'
import { motion } from 'motion/react'
import * as React from 'react'
import { SPRING } from '../lib/motion'

interface RoundActionProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onAnimationStart' | 'onDrag' | 'onDragStart' | 'onDragEnd'> {
  icon: ReactNode
  label: string
}

/**
 * Telegram Wallet-style round action: 44 px filled accent circle, label in link
 * colour below. Press scales to 0.92 with a light haptic. Forwards its ref, so
 * it can be a Drawer/Modal trigger (asChild).
 */
export const RoundAction = React.forwardRef<HTMLButtonElement, RoundActionProps>(
  ({ icon, label, className, onPointerDown, ...props }, ref) => (
    <motion.button
      ref={ref}
      type="button"
      whileTap={{ scale: 0.92 }}
      transition={SPRING.press}
      onPointerDown={(e) => {
        haptic.impact('light')
        onPointerDown?.(e)
      }}
      className={cn('flex w-[76px] select-none flex-col items-center gap-1.5 outline-none disabled:opacity-40', className)}
      {...props}
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-tg-accent text-white [&_svg]:size-6 [&_svg]:stroke-[2.4]">
        {icon}
      </span>
      <Caption level="1" className="text-tg-link">{label}</Caption>
    </motion.button>
  ),
)
RoundAction.displayName = 'RoundAction'
