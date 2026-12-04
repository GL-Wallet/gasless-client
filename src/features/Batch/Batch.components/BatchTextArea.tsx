import type { TextareaProps } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'
import { Textarea } from '@telegram-apps/telegram-ui'
import { forwardRef } from 'react'

/**
 * Temporary stand-in for the shared form TextArea (src/shared/ui/form, being built on
 * ui/main): the same props as TGUI Textarea, on the section colour, no border, r14.
 * Swap the import when the shared one lands.
 */
export const BatchTextArea = forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => (
  <Textarea
    ref={ref}
    {...props}
    className={cn('[&]:!rounded-tile [&_textarea]:!text-[15px] [&_textarea]:leading-5', className)}
  />
))
BatchTextArea.displayName = 'BatchTextArea'
