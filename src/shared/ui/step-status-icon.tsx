import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

/**
 * 30 pt round icon of a setup step (Walt checklist): a green check when done,
 * the step's own icon on the accent when open. Lit like Walt's: a soft
 * top-to-bottom gradient and a 1 pt inner highlight at the top.
 */
export function StepStatusIcon({ done, icon, size = 'm' }: { done: boolean, icon?: ReactNode, /** 'm' 30 pt (Home row), 'l' 40 pt (checklist page). */ size?: 'm' | 'l' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full text-ds-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.28)]',
        size === 'l' ? 'size-10 [&_svg]:size-[22px]' : 'size-[30px] [&_svg]:size-[17px]',
        done ? 'gl-tile--green' : 'gl-tile--accent',
      )}
    >
      {done ? <Check strokeWidth={3} /> : icon}
    </span>
  )
}
