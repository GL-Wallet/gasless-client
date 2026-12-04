import type { ReactNode } from 'react'
import { Headline, IconButton, Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { forwardRef } from 'react'

/**
 * @deprecated Use FloatingSheet (shared/ui/floating-sheet), which owns its scrim.
 * Sheet backdrop (Walt: the page behind dims from #252527 to ~#181818). TGUI's
 * default overlay tints with bg_color at 40%, which on a dark grey page is no
 * dim at all. Black at 40% (dark) / 25% (light), fading in 120 ms so the scrim
 * leads the sheet's spring.
 */
export const SheetOverlay = forwardRef<HTMLDivElement>((_, ref) => (
  <Modal.Overlay
    ref={ref}
    className="fixed inset-0 z-[var(--tgui--z-index--overlay)] bg-ds-scrim"
    style={{ transition: 'opacity 120ms linear' }}
  />
))
SheetOverlay.displayName = 'SheetOverlay'

/**
 * @deprecated Use FloatingSheet `title`.
 * Sheet header (Walt ref-09): a 17 pt semibold title centred, a 36 pt round
 * close button on the right (44 pt hit area). Same on iOS and Android: TGUI's
 * Modal.Header drops its text on Android. The title is the dialog's name.
 */
export function SheetHeader({ title, closeLabel, after }: { title: ReactNode, closeLabel: string, after?: ReactNode }) {
  return (
    <header className="relative flex min-h-14 items-center justify-center px-16 pt-1">
      <Drawer.Title asChild>
        <Headline weight="2" Component="h2" className="m-0 text-center text-ds-text">{title}</Headline>
      </Drawer.Title>
      <div className="absolute right-2.5 top-1.5 flex items-center">
        {after}
        <Modal.Close>
          <IconButton mode="plain" size="s" aria-label={closeLabel} className="group !size-11 !p-0">
            <span className="flex size-9 items-center justify-center rounded-full bg-ds-fill-strong text-ds-text-secondary transition-colors group-active:bg-ds-fill">
              <X className="size-[18px]" strokeWidth={2.4} aria-hidden />
            </span>
          </IconButton>
        </Modal.Close>
      </div>
    </header>
  )
}
