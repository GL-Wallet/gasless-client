import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Check } from 'lucide-react'

/**
 * 30 pt round icon of a setup step (Walt checklist): a green check when done,
 * the step's own icon on the accent when open. Lit like Walt's: a soft
 * top-to-bottom gradient and a 1 pt inner highlight at the top.
 */
export function StepStatusIcon({ done, icon }: { done: boolean, icon?: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-[30px] shrink-0 items-center justify-center rounded-full text-ds-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.28)] [&_svg]:size-[17px]',
        done ? 'gl-tile--green' : 'gl-tile--accent',
      )}
    >
      {done ? <Check strokeWidth={3} /> : icon}
    </span>
  )
}
