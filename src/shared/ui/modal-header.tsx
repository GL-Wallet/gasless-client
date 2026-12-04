import type { ReactNode } from 'react'
import { getTguiPlatform } from '@/shared/lib/telegram/theme'
import { Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'

/**
 * TGUI Modal.Header whose text is the dialog's accessible title. TGUI's header
 * is a plain element, so screen readers announced an untitled dialog (and Radix
 * warned). Drawer.Title comes from the same vaul fork TGUI's Modal is built on,
 * pinned to TGUI 2.1.13's version in package.json.
 * TGUI drops the header text on Android ('base'), so there the title goes in the
 * `before` slot, start-aligned like a Material bottom sheet title.
 */
export function ModalHeader({ children }: { children: ReactNode }) {
  const title = <Drawer.Title className="m-0 text-[17px] font-semibold leading-[22px]">{children}</Drawer.Title>
  if (getTguiPlatform() === 'ios')
    return <Modal.Header>{title}</Modal.Header>
  return <Modal.Header before={<span className="px-1 pt-1">{title}</span>} />
}
