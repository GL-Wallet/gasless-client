import type { ReactNode } from 'react'
import { getTguiPlatform } from '@/shared/lib/telegram/theme'
import { Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * TGUI Modal.Header whose text is the dialog's accessible title. TGUI's header
 * is a plain element, so screen readers announced an untitled dialog (and Radix
 * warned). Drawer.Title comes from the same vaul fork TGUI's Modal is built on,
 * pinned to TGUI 2.1.13's version in package.json.
 * TGUI drops the header text on Android ('base'), so there the title goes in the
 * `before` slot, start-aligned like a Material bottom sheet title.
 */
export function ModalHeader({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const title = <Drawer.Title className="m-0 text-[17px] font-semibold leading-[22px]">{children}</Drawer.Title>
  // Visible close (Walt sheets have one); swipe down and the scrim still close too.
  const close = (
    <Modal.Close>
      <button type="button" aria-label={t('shared.close', 'Close')} className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-60">
        <span aria-hidden className="flex size-[30px] items-center justify-center rounded-full bg-ds-fill text-ds-text-secondary">
          <X className="size-[18px] stroke-[2.5]" />
        </span>
      </button>
    </Modal.Close>
  )
  if (getTguiPlatform() === 'ios')
    return <Modal.Header after={close}>{title}</Modal.Header>
  return <Modal.Header before={<span className="px-1 pt-1">{title}</span>} after={close} />
}
