import type { TFunction } from 'i18next'
import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'
import { CopyToClipboard } from '@/shared/ui/copy-to-clipboard'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from '@/shared/ui/drawer'

import { QrCode } from 'lucide-react'
import React, { memo } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'

interface WalletReceiveDrawerProps {
  address: string
  /** Custom trigger (e.g. a labelled action button). Defaults to a QR icon button. */
  trigger?: ReactNode
}

const MemoizedDrawerContent = memo(
  ({
    address,
    t,
  }: WalletReceiveDrawerProps & { t: TFunction }) => (
    <DrawerContent className="flex flex-col items-center gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
      <DrawerTitle className="pt-2 text-title3">{t('receive.title')}</DrawerTitle>
      <p className="-mt-3 text-center text-subhead text-ds-text-secondary">
        {t('receive.hint', 'Send only USDT (TRC-20) or TRX on the TRON network to this address.')}
      </p>
      <div className="rounded-2xl bg-white p-4 shadow-e1">
        <QRCode value={address} size={184} />
      </div>

      <div className="flex w-full items-center gap-2 rounded-xl bg-ds-fill px-4 py-3">
        <p className="tabular min-w-0 flex-1 break-all font-mono text-footnote text-ds-text">{address}</p>
        <CopyToClipboard value={address} />
      </div>

      <DrawerFooter className="w-full px-0 pb-0">
        <DrawerClose asChild>
          <Button variant="neutral" size="lg">{t('receive.button.close')}</Button>
        </DrawerClose>
      </DrawerFooter>
    </DrawerContent>
  ),
)

export const WalletReceiveDrawer: React.FC<WalletReceiveDrawerProps> = ({
  address,
  trigger,
}) => {
  const { t } = useTranslation()

  return (
    <Drawer>
      <DrawerTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" aria-label={t('receive.title')}>
            <QrCode />
          </Button>
        )}
      </DrawerTrigger>
      <MemoizedDrawerContent address={address} t={t} />
    </Drawer>
  )
}
