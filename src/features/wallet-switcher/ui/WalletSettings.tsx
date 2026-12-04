import type { Wallet } from '@/entities/wallet'
import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { navigateBack, navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { ButtonCell, Cell } from '@telegram-apps/telegram-ui'
import { FileKey2, KeyRound, Pencil, Wallet2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useRemoveWallet } from '../model/useRemoveWallet'
import { RemoveWalletModal } from './RemoveWalletModal'
import { WalletIdentity } from './WalletIdentity'
import { WalletSwitcherSheet } from './WalletSwitcher'

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

/**
 * Wallet settings page (More ▸ Wallets, Walt pattern 2): the active wallet,
 * rename, all wallets (switch, add, connect), backups behind the passcode, and
 * the danger zone in its own card at the bottom. Removing goes through the same
 * confirm + Undo flow as the switcher (spec 015).
 */
export function WalletSettings() {
  const { t } = useTranslation()
  const wallet = useWallet() as Wallet
  const count = useWalletStore(s => s.addresses.length)
  const { authenticate } = useAuth()
  const removeWallet = useRemoveWallet()
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [toRemove, setToRemove] = useState<Wallet>()
  // A connected wallet has no phrase or key in the app (spec 007).
  const external = isExternalWallet(wallet)

  const confirmRemove = async (w: Wallet) => {
    setToRemove(undefined)
    const last = useWalletStore.getState().addresses.length === 1
    await removeWallet(w)
    // Nothing left: the setup screen (Undo is still offered there). Otherwise back to More.
    if (last)
      navigate(ROUTES.HOME)
    else
      navigateBack()
  }

  return (
    <>
      <InsetSection header={t('more.wallet.current', 'Current wallet')}>
        <Cell before={<WalletIdentity wallet={wallet} />} subtitle={short(wallet.address)}>
          {wallet.name}
        </Cell>
        <NavCell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon color="blue"><Pencil /></SettingsIcon>}
          onClick={() => navigateForward(ROUTES.WALLET_UPDATE)}
        >
          {t('ownWallet.switcher.rename', 'Rename')}
        </NavCell>
        <NavCell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon color="indigo"><Wallet2 /></SettingsIcon>}
          value={count}
          onClick={() => {
            hapticImpact('light')
            setSwitcherOpen(true)
          }}
        >
          {t('more.wallet.all', 'All wallets')}
        </NavCell>
      </InsetSection>

      {!external && (
        <InsetSection
          header={t('more.wallet.backup', 'Backup')}
          footer={t('setting.section.securityFooter', 'Anyone with your recovery phrase or private key controls your wallet. Never share them.')}
        >
          <NavCell Component="button" type="button" className="w-full text-left" before={<SettingsIcon color="orange"><FileKey2 /></SettingsIcon>} onClick={() => authenticate({ redirectTo: ROUTES.BACKUP_MNEMONIC })}>
            {t('setting.backupMnemonic', 'Back up recovery phrase')}
          </NavCell>
          <NavCell Component="button" type="button" className="w-full text-left" before={<SettingsIcon color="gray"><KeyRound /></SettingsIcon>} onClick={() => authenticate({ redirectTo: ROUTES.BACKUP_PRIVATE_KEY })}>
            {t('setting.backupPrivateKey', 'Back up private key')}
          </NavCell>
        </InsetSection>
      )}

      <InsetSection
        footer={external
          ? t('ownWallet.disconnect.footer', { defaultValue: 'Gasless forgets this address. Your funds stay in {{wallet}}; connect it again at any time.', wallet: wallet.name })
          : t('setting.remove.footer', 'Removes this wallet from this device only. You can restore it later with its recovery phrase.')}
      >
        <ButtonCell mode="destructive" onClick={() => setToRemove(wallet)}>
          {external
            ? t('ownWallet.disconnect.button', { defaultValue: 'Disconnect {{name}}', name: wallet.name })
            : t('setting.remove.button', { defaultValue: 'Remove {{name}}', name: wallet.name })}
        </ButtonCell>
      </InsetSection>

      <WalletSwitcherSheet open={switcherOpen} onOpenChange={setSwitcherOpen} />
      <RemoveWalletModal wallet={toRemove} onClose={() => setToRemove(undefined)} onConfirm={w => void confirmRemove(w)} />
    </>
  )
}
