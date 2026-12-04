import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Check } from 'lucide-react'

/**
 * 28 pt round icon of a setup step (Walt checklist): a green check when done,
 * the step's own icon on the accent when open.
 */
export function StepStatusIcon({ done, icon }: { done: boolean, icon?: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-ds-on-accent [&_svg]:size-4',
        done ? 'bg-ds-success-fill' : 'bg-ds-accent',
      )}
    >
      {done ? <Check strokeWidth={3} /> : icon}
    </span>
  )
}
