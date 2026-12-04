import type { ReactNode } from 'react'
import { getTguiPlatform } from '@/shared/lib/telegram'
import { Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'

/**
 * TGUI Modal.Header whose text is the dialog's accessible title. TGUI's header
 * is a plain element, so screen readers announced an untitled dialog (and Radix
 * warned). Drawer.Title comes from the same vaul fork TGUI's Modal is built on,
 * pinned to TGUI 2.1.13's version in package.json.
 */
export function ModalHeader({ children, visible = false }: { children: ReactNode, /** Also show the title on Android (TGUI shows it on iOS only). */ visible?: boolean }) {
  // TGUI renders the header text on iOS only. Elsewhere the title stays for
  // screen readers (and Radix's DialogTitle check) without changing the look.
  if (getTguiPlatform() !== 'ios') {
    if (visible) {
      return (
        <Modal.Header before={<Drawer.Title className="m-0 text-[20px] font-medium leading-[24px]">{children}</Drawer.Title>} />
      )
    }
    return (
      <Modal.Header before={<Drawer.Title className="sr-only">{children}</Drawer.Title>} />
    )
  }
  return (
    <Modal.Header>
      <Drawer.Title className="m-0 text-[17px] font-semibold leading-[22px]">{children}</Drawer.Title>
    </Modal.Header>
  )
}
