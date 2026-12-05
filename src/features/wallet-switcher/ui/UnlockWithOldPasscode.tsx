import type { MnemonicWallet } from '@/entities/wallet'
import { Subheadline, Tappable } from '@telegram-apps/telegram-ui'
import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { isMnemonicWallet, planUnlockWithOldPasscode, readWalletArchive, useWalletStore, VaultError } from '@/entities/wallet'
import { getPasscode, PinPad } from '@/kernel/auth'
import { PASSCODE_LENGTH } from '@/kernel/auth/constants'
import { hapticNotify } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'

interface Props {
  wallet: MnemonicWallet
  onClose: () => void
}

/**
 * Recovery for a wallet locked with a previous passcode: the user types that
 * old passcode; it is tried on the wallet's blob (and any blob it kept), the
 * phrase must derive this wallet's address, then it is re-encrypted with the
 * current passcode and verified by a round trip before it is written. The old
 * blob is kept. A wrong code changes nothing.
 */
export function UnlockWithOldPasscode({ wallet, onClose }: Props) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [errorTick, setErrorTick] = useState(0)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  // One attempt at a time; never again once it worked.
  const inFlight = useRef(false)
  const done = useRef(false)

  const fail = (message: string) => {
    hapticNotify('error')
    setError(message)
    setErrorTick(n => n + 1)
    setTimeout(() => {
      setValue('')
      inFlight.current = false
      setBusy(false)
    }, 600)
  }

  const submit = (code: string) => {
    if (inFlight.current || done.current)
      return
    inFlight.current = true
    setBusy(true)
    const current = getPasscode()
    if (!current) {
      fail(t('wallet.vault.locked.appLocked', 'Unlock the app first.'))
      return
    }
    // Let the last dot paint before the (synchronous) key derivation.
    setTimeout(() => {
      void (async () => {
        try {
          // The wallet as stored now (not as it was when the sheet opened).
          const latest = useWalletStore.getState().addresses.find(w => isMnemonicWallet(w) && w.address === wallet.address)
          // Blobs it had before (archived by an earlier re-encryption) are tried too.
          const archive = await readWalletArchive(wallet.address).catch(() => [])
          const plan = isMnemonicWallet(latest) ? await planUnlockWithOldPasscode(latest, code, current, archive) : null
          if (!plan) {
            fail(t('wallet.vault.locked.wrong', 'This passcode doesn’t open this wallet. Try another one.'))
            return
          }
          await useWalletStore.getState().rekeyWallets([plan])
          done.current = true
          hapticNotify('success')
          toast.success(t('wallet.vault.restored', 'Wallet unlocked with your current passcode.'))
          onClose()
        }
        catch (e) {
          fail(e instanceof VaultError && e.code === 'WRONG_WALLET'
            ? t('wallet.vault.wrongWallet', 'This recovery phrase is for a different wallet. Nothing was changed.')
            : t('wallet.vault.locked.saveFailed', 'Couldn’t save. Nothing was changed. Try again.'))
        }
      })()
    }, 60)
  }

  return (
    <FloatingSheet
      className="!bg-ds-bg"
      open
      onOpenChange={(open) => {
        if (!open)
          onClose()
      }}
      titleHidden
      title={t('wallet.vault.locked.enterOld', 'Enter a previous passcode')}
      closeLabel={t('send.close', 'Close')}
    >
      <div data-testid="unlock-old-passcode" className="flex flex-col pb-[var(--ds-safe-bottom)]">
        <PinPad
          title={t('wallet.vault.locked.enterOld', 'Enter a previous passcode')}
          subtitle={error ?? t('wallet.vault.locked.enterOldLead', 'The passcode this wallet was saved with before (or the one you just set).')}
          subtitleError={!!error}
          length={PASSCODE_LENGTH}
          value={value}
          errorTick={errorTick}
          disabled={busy}
          backspaceLabel={t('send.delete', 'Delete')}
          onDigit={(d) => {
            if (inFlight.current || value.length >= PASSCODE_LENGTH)
              return
            setError(undefined)
            const next = value + d
            setValue(next)
            if (next.length === PASSCODE_LENGTH)
              submit(next)
          }}
          onBackspace={() => {
            if (!inFlight.current)
              setValue(prev => prev.slice(0, -1))
          }}
          footer={(
            <Tappable Component="button" type="button" onClick={onClose} className="min-h-11 rounded-full px-4 text-ds-link" data-testid="unlock-old-cancel">
              <Subheadline level="1" weight="2" Component="span">{t('send.close', 'Close')}</Subheadline>
            </Tappable>
          )}
        />
      </div>
    </FloatingSheet>
  )
}
