import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@/shared/lib/utils'
import './illustrations.css'

/**
 * The Telegram-blue gradient surface (.tg-hero in illustrations.css), built from
 * themeParams button_color. Use it only on hero moments (welcome, add to home),
 * as Walt does; every other screen stays on bg/secondary_bg. Text inside is white.
 */
export function HeroSurface({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={cn('tg-hero', className)} />
}
