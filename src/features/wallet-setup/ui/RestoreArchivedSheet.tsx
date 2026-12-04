import { useAppSettingsStore } from '@/entities/app-settings'
import { listArchivedAddresses, useWalletStore, VaultError } from '@/entities/wallet'
import { shortAddress } from '@/features/wallet-switcher/model/walletId'
import { PinPad } from '@/kernel/auth'
import { PASSCODE_LENGTH } from '@/kernel/auth/constants'
import { ROUTES } from '@/shared/constants/routes'
import { withPageTransition } from '@/shared/lib/motion'
import { hapticNotify } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection, NavCell } from '@/shared/ui/walt'
import { Text, Title } from '@telegram-apps/telegram-ui'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { restoreArchivedWallet } from '../model/restoreArchived'
import { useWalletSetupStatus } from '../model/setupStatus'

/**
 * Archived wallets (kept by sign-out) that are not in the app: what "Restore a
 * previous wallet" offers. Empty when there are none or storage can't be read.
 */
export function useArchivedWallets(): string[] {
  const addresses = useWalletStore(s => s.addresses)
  const [archived, setArchived] = useState<string[]>([])
  useEffect(() => {
    let cancelled = false
    listArchivedAddresses().then(
      list => !cancelled && setArchived(list),
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [addresses.length])
  return archived.filter(a => !addresses.some(w => w.address === a))
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  addresses: string[]
}

/**
 * "Restore a previous wallet": pick an archived wallet, enter the passcode it
 * was saved with; its phrase is opened from the archive (it must derive the
 * same address) and imported. A wrong code changes nothing.
 */
export function RestoreArchivedSheet({ open, onOpenChange, addresses }: Props) {
  const { t } = useTranslation()
  const markCreated = useWalletSetupStatus(s => s.markCreated)
  const updateSettings = useAppSettingsStore(s => s.updateSettings)
  const [picked, setPicked] = useState<string | null>(addresses.length === 1 ? addresses[0] : null)
  const [code, setCode] = useState('')
  const [errorTick, setErrorTick] = useState(0)
  const [error, setError] = useState<string>()
  const busy = useRef(false)

  useEffect(() => {
    if (!open) {
      setCode('')
      setError(undefined)
      setPicked(addresses.length === 1 ? addresses[0] : null)
    }
  }, [open, addresses])

  const fail = (message: string) => {
    hapticNotify('error')
    setError(message)
    setErrorTick(n => n + 1)
    setTimeout(() => {
      setCode('')
      busy.current = false
    }, 600)
  }

  const submit = async (address: string, entered: string) => {
    busy.current = true
    try {
      const result = await restoreArchivedWallet(address, entered)
      if (result === 'failed') {
        fail(t('onboarding.restore.failed', 'Couldn’t finish restoring. Try again with the same passcode.'))
        return
      }
      // The phrase was never confirmed in this app: Home keeps reminding to back it up.
      if (result === 'added')
        markCreated(address)
      hapticNotify('success')
      toast.success(t('onboarding.restore.done', 'Wallet restored.'))
      onOpenChange(false)
      withPageTransition(() => {
        updateSettings({ isNewest: false })
        navigate(ROUTES.HOME, { replace: true })
      })
    }
    catch (e) {
      fail(e instanceof VaultError && e.code === 'WRONG_PASSCODE'
        ? t('wallet.vault.locked.wrong', 'This passcode doesn’t open this wallet. Try another one.')
        : t('onboarding.restore.failed', 'Couldn’t finish restoring. Try again with the same passcode.'))
    }
  }

  return (
    <FloatingSheet
      className="!bg-ds-bg"
      open={open}
      onOpenChange={onOpenChange}
      titleHidden
      title={t('onboarding.restore.title', 'Restore a previous wallet')}
      closeLabel={t('send.close', 'Close')}
    >
      <div className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)]" data-testid="restore-archived-sheet">
        {!picked && (
          <>
            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              <Sticker name={STICKER_FOR.restoreArchive} size={96} />
              <Title level="2" weight="1" Component="h2">{t('onboarding.restore.title', 'Restore a previous wallet')}</Title>
              <Text className="text-ds-text-secondary">{t('onboarding.restore.lead', 'These wallets were on this account before. Pick one and enter the passcode it used.')}</Text>
            </div>
            <InsetSection>
              {addresses.map(a => (
                <NavCell key={a} Component="button" type="button" className="w-full text-left" onClick={() => setPicked(a)} data-testid="restore-archived-row">
                  <span className="tabular">{shortAddress(a)}</span>
                </NavCell>
              ))}
            </InsetSection>
          </>
        )}
        {picked && (
          <PinPad
            sticker="restoreArchive"
            title={t('onboarding.restore.enterPasscode', 'Enter the passcode this wallet used')}
            subtitle={error ?? shortAddress(picked)}
            subtitleError={!!error}
            length={PASSCODE_LENGTH}
            value={code}
            errorTick={errorTick}
            backspaceLabel={t('send.delete', 'Delete')}
            onDigit={(d) => {
              if (busy.current || code.length >= PASSCODE_LENGTH)
                return
              setError(undefined)
              const next = code + d
              setCode(next)
              if (next.length === PASSCODE_LENGTH)
                void submit(picked, next)
            }}
            onBackspace={() => !busy.current && setCode(c => c.slice(0, -1))}
          />
        )}
      </div>
    </FloatingSheet>
  )
}
