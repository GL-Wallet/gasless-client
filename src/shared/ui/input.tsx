import { cn } from '@/shared/lib/utils'

import * as React from 'react'

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-12 w-full rounded-xl border-0 bg-ds-surface px-4 py-2 text-body text-ds-text caret-ds-accent shadow-e1 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-ds-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-accent aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-ds-danger disabled:cursor-not-allowed disabled:opacity-40',
          className,
        )}
        ref={ref}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

export { Input }
