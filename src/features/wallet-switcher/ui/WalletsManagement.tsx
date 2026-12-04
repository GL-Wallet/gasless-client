import type { Wallet } from '@/entities/wallet'
import { isExternalWallet, useLockedWallets, useWalletStore } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { ConnectWalletSheet } from '@/features/wallet-connect/ui/ConnectWalletSheet'
import { useWalletSetupActions } from '@/features/wallet-setup'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticImpact } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection, KeyGlyph, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { shortAddress, walletId } from '../model/walletId'
import { WalletIdentity } from './WalletIdentity'

export function usd(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}

export function walletDetailPath(wallet: Pick<Wallet, 'kind' | 'address'>) {
  return ROUTES.SETTINGS_WALLET_DETAIL.replace(':id', encodeURIComponent(walletId(wallet)))
}

/**
 * More ▸ Wallets (Walt pattern 2, GLASS-AND-LIFE C "Wallets"): every wallet as
 * a row (identity, name, "Active" or where its keys live, the short address, the
 * last known $ balance); a tap opens that wallet's own page, where it is renamed,
 * backed up or removed. Under it: create, import and connect.
 */
export function WalletsManagement() {
  const { t, i18n } = useTranslation()
  const addresses = useWalletStore(s => s.addresses)
  const activeIndex = useWalletStore(s => s.activeIndex)
  const { isBusy, handleCreate, handleImport } = useWalletSetupActions()
  const [connectOpen, setConnectOpen] = useState(false)
  const locked = useLockedWallets()
  const telegram = isTelegramRuntime()
  const connectReady = isFlagOn('ownWallet') || !telegram
  const total = addresses.reduce((sum, w) => sum + (w.balances?.USDT ?? 0), 0)

  const start = (go: () => void) => () => {
    if (isBusy)
      return
    hapticImpact('light')
    withPageTransition(go)
  }

  const add = [
    telegram && (
      <NavCell
        key="create"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon color="accent"><Plus strokeWidth={2.6} /></SettingsIcon>}
        subtitle={t('onboarding.choose.createSub', 'New address, new 12-word phrase')}
        onClick={start(() => void handleCreate())}
        data-testid="wallets-create"
      >
        {t('more.wallets.create', 'Create a new wallet')}
      </NavCell>
    ),
    telegram && (
      <NavCell
        key="import"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon color="green"><KeyGlyph /></SettingsIcon>}
        subtitle={t('onboarding.choose.importSub', 'Restore it with your 12 words')}
        onClick={start(() => void handleImport())}
        data-testid="wallets-import"
      >
        {t('more.wallets.import', 'Import a wallet')}
      </NavCell>
    ),
    connectReady && (
      <NavCell
        key="connect"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<span className="flex size-[30px] items-center justify-center"><Sticker name={STICKER_FOR.connectWallet} size={30} /></span>}
        subtitle={t('onboarding.choose.connectSub', 'Use a wallet app you already have')}
        onClick={() => {
          hapticImpact('light')
          setConnectOpen(true)
        }}
        data-testid="wallets-connect"
      >
        {t('ownWallet.switcher.connectWallet', 'Connect a wallet')}
      </NavCell>
    ),
  ].filter(Boolean)

  return (
    <>
      <InsetSection
        header={t('more.wallets.yours', { count: addresses.length, defaultValue: 'Your wallets · {{count}}' })}
        footer={addresses.length > 1
          ? <span className="tabular">{t('more.wallets.total', { defaultValue: 'Together {{total}}. Tap a wallet to rename, back up or remove it.', total: usd(total, i18n.language) })}</span>
          : t('more.wallets.tapHint', 'Tap a wallet to rename, back up or remove it.')}
        data-testid="wallets-list"
      >
        {addresses.map((wallet, index) => {
          const active = index === activeIndex
          return (
            <NavCell
              key={walletId(wallet)}
              Component="button"
              type="button"
              className="walt-cell-60 w-full text-left"
              aria-current={active ? 'true' : undefined}
              before={<WalletIdentity wallet={wallet} />}
              subtitle={(
                <span className="tabular">
                  {locked.includes(wallet.address) && !isExternalWallet(wallet)
                    ? <span className="text-ds-destructive" data-testid="wallets-row-locked">{t('wallet.vault.locked.short', 'Locked · old passcode')}</span>
                    : active
                      ? <span className="text-ds-link">{t('more.wallets.active', 'Active')}</span>
                      : isExternalWallet(wallet) ? walletKindLabel(wallet) : t('more.wallets.inApp', 'In-app')}
                  {' · '}
                  {shortAddress(wallet.address)}
                </span>
              )}
              value={<span className="tabular"><HiddenAmount>{usd(wallet.balances?.USDT ?? 0, i18n.language)}</HiddenAmount></span>}
              onClick={() => {
                hapticImpact('light')
                navigateForward(walletDetailPath(wallet))
              }}
              data-testid="wallets-row"
            >
              <span className="block truncate">{wallet.name}</span>
            </NavCell>
          )
        })}
      </InsetSection>

      {add.length > 0 && (
        <InsetSection header={t('more.wallets.add', 'Add a wallet')}>
          {add}
        </InsetSection>
      )}

      <ConnectWalletSheet
        open={connectOpen}
        onOpenChange={setConnectOpen}
        entry="settings"
        onConnected={() => setConnectOpen(false)}
      />
    </>
  )
}
