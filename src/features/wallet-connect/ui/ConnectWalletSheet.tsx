import type { ConnectState } from '../model/useConnectWallet'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { useTranslation } from 'react-i18next'
import { ConnectMethods } from './ConnectMethods'

export interface ConnectWalletSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Analytics: where it was opened from (switcher, onboarding, setup, receive). */
  entry: string
  /** Opened from inside another sheet (the wallet switcher). */
  nested?: boolean
  /** After the wallet was added and selected. Default: the sheet just closes. */
  onConnected?: (address: string) => void
  /** DEV gallery only: open in this state. */
  previewState?: ConnectState
}

/**
 * "Connect a wallet" as a bottom sheet (spec 015). The same methods as the
 * /connect-wallet page; the new wallet becomes the active one and the sheet
 * closes, so the user stays where they were.
 */
export function ConnectWalletSheet({ open, onOpenChange, entry, nested, onConnected, previewState }: ConnectWalletSheetProps) {
  const { t } = useTranslation()
  return (
    <FloatingSheet
      className="ds-aa !bg-ds-bg"
      open={open}
      onOpenChange={onOpenChange}
      nested={nested}
      title={t('ownWallet.connect.sheetTitle', { defaultValue: 'Connect a wallet' })}
    >
      <div className="max-h-[80vh] overflow-y-auto px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&_header:first-of-type]:!pt-0" data-testid="connect-wallet">
        {open && (
          <ConnectMethods
            entry={entry}
            previewState={previewState}
            onConnected={(address) => {
              onOpenChange(false)
              onConnected?.(address)
            }}
          />
        )}
      </div>
    </FloatingSheet>
  )
}
