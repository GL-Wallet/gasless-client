import type { ReactNode } from 'react'
import { getTguiPlatform } from '@/shared/lib/telegram'
import { Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * A dimmed backdrop for sheets (spec 015). TGUI's default overlay washes the
 * page with the theme background (white in light mode), which keeps the page
 * behind looking active; a black 40 % dim focuses the sheet like iOS sheets.
 */
export const SHEET_OVERLAY = <Modal.Overlay style={{ background: 'rgba(0, 0, 0, .4)' }} />

/** Round X in a 44 px target that closes the sheet (spec 015). */
export function SheetCloseButton() {
  const { t } = useTranslation()
  return (
    <Modal.Close>
      <button
        type="button"
        aria-label={t('ownWallet.close', 'Close')}
        className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
        data-testid="sheet-close"
      >
        <span aria-hidden className="flex size-[30px] items-center justify-center rounded-full bg-ds-fill text-ds-text-secondary">
          <X className="size-4" strokeWidth={2.5} />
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
 * TGUI renders the header text on iOS only. `titleOnAndroid` (spec 015) shows
 * it on the other platforms too, left-aligned as Material sheets do, so the
 * sheet keeps a visible and accessible title there. `close` adds the X button.
 */
export function ModalHeader({ children, before, after, titleOnAndroid, close }: { children: ReactNode, before?: ReactNode, after?: ReactNode, titleOnAndroid?: boolean, close?: boolean }) {
  const ios = getTguiPlatform() === 'ios'
  const trailing = close
    ? (
        <span className="flex items-center">
          {after}
          <SheetCloseButton />
        </span>
      )
    : after
  if (titleOnAndroid && !ios) {
    return (
      <Modal.Header
        before={<Drawer.Title className="m-0 whitespace-nowrap pl-2 text-[20px] font-semibold leading-[26px] text-ds-text">{children}</Drawer.Title>}
        after={trailing}
      />
    )
  }
  return (
    <Modal.Header before={before} after={trailing}>
      <Drawer.Title className="m-0 text-[17px] font-semibold leading-[22px]">{children}</Drawer.Title>
    </Modal.Header>
  )
}
