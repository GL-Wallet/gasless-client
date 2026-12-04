import type { Wallet } from '@/entities/wallet'
import { isExternalWallet, isMnemonicWallet, useLockedWallets, useWalletStore } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { useWalletSetupEntry } from '@/features/wallet-setup/model/setupStatus'
import { ignoreAuthCancel, useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { navigateBack, navigateForward, SPRING } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { DocumentGlyph, InsetSection, KeyGlyph, NavCell, PencilGlyph, SettingsIcon } from '@/shared/ui/walt'
import { ButtonCell, Cell, Subheadline, Tappable, Text, Title } from '@telegram-apps/telegram-ui'
import { Check, CircleCheck, Copy } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useRemoveWallet } from '../model/useRemoveWallet'
import { shortAddress, walletId } from '../model/walletId'
import { RemoveWalletModal } from './RemoveWalletModal'
import { UnlockWithOldPasscode } from './UnlockWithOldPasscode'
import { WalletActionsModal } from './WalletActionsModal'
import { WalletAvatar } from './WalletAvatar'
import { usd } from './WalletsManagement'

/**
 * One wallet's own page (More ▸ Wallets ▸ wallet): who it is (72 identity on
 * the glow, name, balance, address chip that copies, where its keys live), then
 * "Use this wallet", Rename, the backups (in-app wallets only) and, in its own
 * card at the bottom, Remove / Disconnect with the same confirm + Undo as the
 * switcher (spec 015). The backup screens work on the active wallet, so opening
 * one from another wallet's page makes that wallet active first.
 */
export function WalletDetail({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const addresses = useWalletStore(s => s.addresses)
  const activeIndex = useWalletStore(s => s.activeIndex)
  const index = addresses.findIndex(w => walletId(w) === id)
  const wallet = index >= 0 ? addresses[index] : undefined
  const active = index === activeIndex
  const external = isExternalWallet(wallet)
  const { entry } = useWalletSetupEntry(wallet?.address)
  const backupPending = !external && entry?.backup === 'pending'
  const { authenticate } = useAuth()
  const { copy } = useCopyToClipboard()
  const removeWallet = useRemoveWallet()
  const [renaming, setRenaming] = useState<Wallet>()
  const [toRemove, setToRemove] = useState<Wallet>()
  const [unlockOld, setUnlockOld] = useState(false)
  // Encrypted with a previous passcode: kept as is, offered recovery (never removed).
  const locked = useLockedWallets().includes(wallet?.address ?? '') && isMnemonicWallet(wallet)

  // Removed elsewhere (or a stale link): back to the list.
  useEffect(() => {
    if (!wallet && !toRemove)
      navigate(ROUTES.SETTINGS_WALLET, { replace: true })
  }, [wallet, toRemove])

  if (!wallet)
    return null

  const makeActive = () => {
    const i = useWalletStore.getState().addresses.findIndex(w => walletId(w) === id)
    if (i >= 0 && i !== useWalletStore.getState().activeIndex)
      useWalletStore.getState().setActiveWallet(i)
  }

  const copyAddress = () => {
    void copy(wallet.address, 2500)
    hapticNotify('success')
    toast(t('receive.page.copiedToastWalt', 'Address copied to clipboard.'), {
      id: 'address-copied',
      icon: <Copy className="size-6 shrink-0" aria-hidden />,
      className: 'walt-toast',
    })
  }

  const backup = (to: string) => () => {
    makeActive()
    authenticate({ redirectTo: to }).catch(ignoreAuthCancel)
  }

  const confirmRemove = async (w: Wallet) => {
    const last = useWalletStore.getState().addresses.length === 1
    await removeWallet(w)
    setToRemove(undefined)
    // Nothing left: the setup screen (Undo is still offered there). Otherwise back to the list.
    if (last)
      navigate(ROUTES.HOME)
    else
      navigateBack()
  }

  return (
    <>
      <header className="ml-profile" data-testid="wallet-detail">
        <span aria-hidden className="ml-ambient" />
        <m.span className="ml-avatar" initial={{ scale: 0.82, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop}>
          <WalletAvatar wallet={wallet} size={72} />
        </m.span>
        <div className="flex flex-col items-center gap-0.5">
          <Title level="2" weight="1" Component="h1" className="max-w-full truncate text-ds-text">{wallet.name}</Title>
          <Text className="tabular text-ds-text-secondary"><HiddenAmount>{usd(wallet.balances?.USDT ?? 0, i18n.language)}</HiddenAmount></Text>
        </div>
        <div className="ml-chips">
          <Tappable
            Component="button"
            type="button"
            className="ml-chip glass--thin"
            aria-label={t('more.profile.copyA11y', { defaultValue: 'Copy address {{address}}', address: wallet.address })}
            onClick={copyAddress}
          >
            <Subheadline level="1" weight="2" className="tabular">{shortAddress(wallet.address)}</Subheadline>
            <Copy aria-hidden />
          </Tappable>
          <span className={active ? 'ml-chip ml-chip--success' : 'ml-chip ml-chip--neutral'}>
            {active && <CircleCheck aria-hidden />}
            <Subheadline level="1" weight="2">
              {active
                ? t('more.wallets.active', 'Active')
                : external ? walletKindLabel(wallet) : t('more.wallets.inApp', 'In-app')}
            </Subheadline>
          </span>
        </div>
      </header>

      <InsetSection>
        {[
          !active && (
            <Cell
              key="use"
              Component="button"
              type="button"
              className="w-full text-left"
              before={<SettingsIcon color="accent"><Check strokeWidth={3} /></SettingsIcon>}
              onClick={() => {
                hapticSelection()
                makeActive()
              }}
              data-testid="wallet-detail-use"
            >
              {t('more.wallet.use', 'Use this wallet')}
            </Cell>
          ),
          <NavCell
            key="rename"
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon color="blue"><PencilGlyph /></SettingsIcon>}
            onClick={() => {
              hapticImpact('light')
              setRenaming(wallet)
            }}
            data-testid="wallet-detail-rename"
          >
            {t('ownWallet.switcher.rename', 'Rename')}
          </NavCell>,
        ].filter(Boolean)}
      </InsetSection>

      {locked && (
        <InsetSection
          header={t('wallet.vault.locked.header', 'Locked with a previous passcode')}
          footer={t('wallet.vault.locked.footer', 'This wallet was saved with an older passcode. It is safe and nothing was removed. Unlock it with that passcode, or restore it with its 12 words.')}
          data-testid="wallet-detail-locked"
        >
          <NavCell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon color="green"><KeyGlyph /></SettingsIcon>}
            onClick={() => {
              hapticImpact('light')
              setUnlockOld(true)
            }}
            data-testid="wallet-detail-unlock-old"
          >
            {t('wallet.vault.locked.unlockOld', 'Unlock with old passcode')}
          </NavCell>
          <NavCell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon color="orange"><DocumentGlyph /></SettingsIcon>}
            onClick={() => {
              hapticImpact('light')
              navigateForward(ROUTES.WALLET_IMPORT)
            }}
            data-testid="wallet-detail-restore-phrase"
          >
            {t('wallet.vault.locked.restorePhrase', 'Restore with recovery phrase')}
          </NavCell>
        </InsetSection>
      )}

      {!external && !locked && (
        <InsetSection
          header={t('more.wallet.backup', 'Backup')}
          footer={t('setting.section.securityFooter', 'Anyone with your recovery phrase or private key controls your wallet. Never share them.')}
        >
          <NavCell
            Component="button"
            type="button"
            className="w-full text-left"
            before={(
              <span className="ml-badge-wrap">
                <SettingsIcon color="orange"><DocumentGlyph /></SettingsIcon>
                {backupPending && <span aria-hidden className="ml-badge" />}
              </span>
            )}
            value={backupPending ? t('more.backup.pending', 'Not saved') : undefined}
            onClick={backupPending
              ? () => {
                  makeActive()
                  navigateForward(`${ROUTES.SEED_PHRASE}?from=home`)
                }
              : backup(ROUTES.BACKUP_MNEMONIC)}
          >
            {t('setting.backupMnemonic', 'Back up recovery phrase')}
          </NavCell>
          <NavCell Component="button" type="button" className="w-full text-left" before={<SettingsIcon color="gray"><KeyGlyph /></SettingsIcon>} onClick={backup(ROUTES.BACKUP_PRIVATE_KEY)}>
            {t('setting.backupPrivateKey', 'Back up private key')}
          </NavCell>
        </InsetSection>
      )}

      {/* A locked wallet can't be backed up yet: no Remove until it is unlocked (zero key loss). */}
      {!locked && (
        <InsetSection
          footer={external
            ? t('ownWallet.disconnect.footer', { defaultValue: 'Gasless forgets this address. Your funds stay in {{wallet}}; connect it again at any time.', wallet: walletKindLabel(wallet) })
            : t('setting.remove.footer', 'Removes this wallet from this device only. You can restore it later with its recovery phrase.')}
        >
          <ButtonCell mode="destructive" className="walt-row-44" onClick={() => setToRemove(wallet)} data-testid="wallet-detail-remove">
            {external
              ? t('more.wallet.disconnect', 'Disconnect wallet')
              : t('setting.remove.confirmButton', 'Remove wallet')}
          </ButtonCell>
        </InsetSection>
      )}

      <WalletActionsModal wallet={renaming} renameOnly nested={false} onClose={() => setRenaming(undefined)} />
      {unlockOld && isMnemonicWallet(wallet) && <UnlockWithOldPasscode wallet={wallet} onClose={() => setUnlockOld(false)} />}
      <RemoveWalletModal wallet={toRemove} onClose={() => setToRemove(undefined)} onConfirm={w => void confirmRemove(w)} />
    </>
  )
}
