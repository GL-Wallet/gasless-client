import type { ReactNode } from 'react'
import { getTguiPlatform } from '@/shared/lib/telegram/theme'
import { Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * Backdrop for sheets: a real dim (TGUI's default overlay washes the page with
 * the theme background), so the sheet reads as a layer above the page. Pass as
 * Modal `overlayComponent`.
 */
export function ModalScrim() {
  return <Modal.Overlay style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }} />
}

/** The same scrim as an element, for `overlayComponent={SHEET_OVERLAY}` (spec 015). */
export const SHEET_OVERLAY = <ModalScrim />

/** Round X in a 44 px target that closes the sheet (Walt sheets have one). */
export function SheetCloseButton() {
  const { t } = useTranslation()
  return (
    <Modal.Close>
      <button
        type="button"
        aria-label={t('shared.close', 'Close')}
        className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-60"
        data-testid="sheet-close"
      >
        <span aria-hidden className="flex size-[30px] items-center justify-center rounded-full bg-ds-fill text-ds-text-secondary">
          <X className="size-[18px] stroke-[2.5]" />
        </span>
      </button>
    </Modal.Close>
  )
}

/**
 * TGUI Modal.Header whose text is the dialog's accessible title. TGUI's header
 * is a plain element, so screen readers announced an untitled dialog (and Radix
 * warned). Drawer.Title comes from the same vaul fork TGUI's Modal is built on,
 * pinned to TGUI 2.1.13's version in package.json.
 *
 * TGUI renders the header's children only on iOS. On Android and desktop
 * ("base") the title goes in the `before` slot instead, left-aligned like a
 * Material sheet, so it is visible (and named) on every platform. Every sheet
 * gets the close X (`close={false}` to hide it); `after` goes before the X.
 */
export function ModalHeader({ children, before, after, close = true }: {
  children: ReactNode
  /** iOS only: a leading control (e.g. Back). */
  before?: ReactNode
  after?: ReactNode
  close?: boolean
  /** @deprecated The title shows on every platform now. */
  titleOnAndroid?: boolean
  /** @deprecated The title shows on every platform now. */
  visible?: boolean
}) {
  const title = <Drawer.Title className="m-0 text-[17px] font-semibold leading-[22px] text-ds-text">{children}</Drawer.Title>
  const trailing = close
    ? (
        <span className="flex items-center">
          {after}
          <SheetCloseButton />
        </span>
      )
    : after
  if (getTguiPlatform() === 'ios')
    return <Modal.Header before={before} after={trailing}>{title}</Modal.Header>
  return (
    <Modal.Header
      // TGUI gives before and after half the row each; the title takes the rest.
      className="[&>div:first-child]:!min-w-0 [&>div:first-child]:!flex-[1_1_auto] [&>div:last-child]:!flex-none"
      before={(
        <span className="flex items-center px-1 pt-1">
          {before}
          {title}
        </span>
      )}
      after={trailing}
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
