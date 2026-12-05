import { Chip } from '@telegram-apps/telegram-ui'
import { ClipboardPaste } from 'lucide-react'
import { m } from 'motion/react'

/**
 * Smart paste (delight pack): a glass pill "Paste TQ5N…8cBz" over the address
 * field when the clipboard holds a valid TRON address. The caller decides what
 * is valid; this only shows it and reports the tap.
 */
export function PasteChip({ label, onPaste }: { label: string, onPaste: () => void }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 520, damping: 34 }}
      className="flex justify-center"
    >
      <Chip
        Component="button"
        type="button"
        mode="elevated"
        data-testid="paste-chip"
        onClick={onPaste}
        before={<ClipboardPaste className="size-4 text-ds-link" aria-hidden />}
        className="glass !min-h-11 !rounded-full !px-3.5 outline-none transition-transform duration-100 focus-visible:ring-2 focus-visible:ring-ds-accent active:scale-95"
      >
        <span className="tabular text-ds-text">{label}</span>
      </Chip>
    </m.div>
  )
}
