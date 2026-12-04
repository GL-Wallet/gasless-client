import type { ReactNode } from 'react'
import { getTguiPlatform } from '@/shared/lib/telegram'
import { Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * TGUI Modal.Header whose text is the dialog's accessible title. TGUI's header
 * is a plain element, so screen readers announced an untitled dialog (and Radix
 * warned). Drawer.Title comes from the same vaul fork TGUI's Modal is built on,
 * pinned to TGUI 2.1.13's version in package.json.
 *
 * TGUI renders the header's children only on iOS. On Android and desktop
 * ("base") the title goes in the `before` slot instead, left-aligned like a
 * Material sheet, so it is visible (and named) on every platform.
 */
export function ModalHeader({ children }: { children: ReactNode }) {
  if (getTguiPlatform() === 'ios') {
    return (
      <Modal.Header>
        <Drawer.Title className="m-0 text-[17px] font-semibold leading-[22px]">{children}</Drawer.Title>
      </Modal.Header>
    )
  }
  return (
    <Modal.Header
      // TGUI gives before and after half the row each; the title takes it all.
      className="[&>div:first-child]:!min-w-0 [&>div:first-child]:!flex-[1_1_auto] [&>div:last-child]:!flex-none"
      before={<Drawer.Title className="m-0 px-1 text-[17px] font-semibold leading-[22px] text-ds-text">{children}</Drawer.Title>}
    />
  )
}

/**
 * Sheet header with only a 30 pt round close button on the right (Walt's
 * sheets with a sticker): the title lives in the content, as `SheetTitle`.
 */
export function ModalCloseHeader() {
  const { t } = useTranslation()
  return (
    <Modal.Header
      className="[&>div:last-child]:!flex-none"
      after={(
        <Modal.Close>
          <button
            type="button"
            aria-label={t('shared.close', 'Close')}
            className="flex size-[30px] items-center justify-center rounded-full bg-ds-fill-strong text-ds-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70"
          >
            <X className="size-[18px]" strokeWidth={2.4} aria-hidden />
          </button>
        </Modal.Close>
      )}
    />
  )
}

/** The dialog's accessible title, for sheets that show it in the content. */
export function SheetTitle({ children, className }: { children: ReactNode, className?: string }) {
  return <Drawer.Title className={className}>{children}</Drawer.Title>
}

/**
 * Backdrop for sheets: a real dim (TGUI's default is faint), so the sheet reads
 * as a layer above the page. Pass as Modal `overlayComponent`.
 */
export function ModalScrim() {
  return <Modal.Overlay style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }} />
}
