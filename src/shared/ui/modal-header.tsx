import type { ReactNode } from 'react'
import { Drawer } from '@xelene/vaul-with-scroll-fix'

/**
 * The dialog's accessible title, for sheets that show their name in the content
 * instead of the header (`FloatingSheet` `title`, which is the same Drawer.Title).
 * Drawer.Title comes from the vaul fork TGUI's Modal is built on, pinned to TGUI
 * 2.1.13's version in package.json; it is what sets `aria-labelledby` on the
 * `role=dialog` element.
 *
 * This module used to also export `ModalHeader`, `SheetCloseButton`, `ModalScrim` and
 * `SHEET_OVERLAY`: a second header (a 36 pt filled circle) and a second scrim
 * (rgba(0,0,0,.5)). Both contradicted the one-sheet rules — a 44 pt glass close and
 * the scrim owned by FloatingSheet — and nothing imported them, so they are gone.
 */
export function SheetTitle({ children, className }: { children: ReactNode, className?: string }) {
  return <Drawer.Title className={className}>{children}</Drawer.Title>
}
