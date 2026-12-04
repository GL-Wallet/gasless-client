import type { VariantProps } from 'class-variance-authority'
import { cn } from '@/shared/lib/utils'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'

import { Loader2 } from 'lucide-react'
import * as React from 'react'

/**
 * Button hierarchy (spec 005). One `primary` per screen.
 * - primary: filled Telegram accent, the main action.
 * - secondary: accent tint, an alternative action.
 * - neutral: grey fill, low-emphasis actions in lists and cards.
 * - ghost / plain: text-only, tertiary actions.
 * - destructive: filled danger, irreversible actions.
 * `default`, `outline` and `link` are kept as aliases for unmigrated screens.
 */
const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[transform,opacity,background-color] duration-150 active:scale-[0.98] active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ds-bg disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-ds-accent text-ds-on-accent',
        secondary: 'bg-ds-accent-tint text-ds-link',
        neutral: 'bg-ds-fill-strong text-ds-text',
        ghost: 'text-ds-link active:bg-ds-fill',
        plain: 'text-ds-link underline-offset-4 active:underline',
        destructive: 'bg-ds-danger-solid text-white',
        // Aliases for unmigrated screens.
        default: 'bg-ds-accent text-ds-on-accent',
        outline: 'bg-ds-fill-strong text-ds-text',
        link: 'text-ds-link underline-offset-4 active:underline',
      },
      size: {
        lg: 'h-[3.125rem] rounded-full px-5 text-headline',
        default: 'h-12 rounded-full px-4 text-headline',
        sm: 'h-9 rounded-full px-3 text-subhead [&_svg]:size-4',
        icon: 'size-10 rounded-full [&_svg]:size-5',
        inline: 'h-auto p-0 text-subhead',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean
  isLoading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={isLoading || disabled}
        aria-busy={isLoading || undefined}
        {...props}
      >
        {asChild
          ? children
          : (
              <>
                {isLoading && <Loader2 className="animate-spin" aria-hidden />}
                {children}
              </>
            )}
      </Comp>
    )
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
