import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useLockedWallets } from '@/entities/wallet'

/**
 * Once per unlock: tells the user that some wallets are still encrypted with a
 * previous passcode (an older build set a new passcode without re-encrypting
 * them). They are kept; More ▸ Wallets offers the recovery. Renders nothing.
 */
export function LockedWalletsNotice() {
  const { t } = useTranslation()
  const locked = useLockedWallets()
  const shown = useRef(false)
  useEffect(() => {
    if (!locked.length || shown.current)
      return
    shown.current = true
    toast(t('wallet.vault.locked.notice', { count: locked.length, defaultValue: 'A wallet is locked with a previous passcode. It’s safe: open More ▸ Wallets to unlock it.' }), { id: 'wallets-locked', duration: 6000 })
  }, [locked.length, t])
  return null
}
