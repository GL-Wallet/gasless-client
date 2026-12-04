import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { ModalHeader, ModalScrim } from '@/shared/ui/modal-header'
import { Button, Modal, Placeholder, Title } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * "Open Gasless in one tap" sheet (Walt pattern). Shown once per device after
 * the first confirmed success (`useAddToHomePrompt`). One action; dismissing
 * is the sheet's own close or "Not now".
 */
export function AddToHomePrompt({ open, onOpenChange, onAdd }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: () => void
}) {
  const { t } = useTranslation()
  return (
    <Modal
      className="!bg-ds-surface"
      overlayComponent={<ModalScrim />}
      open={open}
      onOpenChange={onOpenChange}
      // The visible title is the Placeholder's; the header keeps the grabber and names the dialog.
      header={<ModalHeader><span className="sr-only">{t('addToHome.title', 'Open Gasless in one tap')}</span></ModalHeader>}
    >
      <div className="flex flex-col items-center gap-2 px-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
        <Placeholder
          className="!px-2 !pb-2 !pt-0"
          header={<Title level="2" weight="1" Component="span">{t('addToHome.title', 'Open Gasless in one tap')}</Title>}
          description={t('addToHome.text', 'Open your wallet straight from your home screen, no chat needed.')}
        >
          <Sticker name={STICKER_FOR.addToHome} size={120} />
        </Placeholder>
        <div className="flex w-full flex-col gap-2">
          <Button mode="filled" size="l" stretched className="!flex-none" onClick={onAdd}>
            {t('addToHome.add', 'Add to Home Screen')}
          </Button>
          <Button mode="plain" size="l" stretched className="!flex-none" onClick={() => onOpenChange(false)}>
            {t('addToHome.notNow', 'Not now')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
