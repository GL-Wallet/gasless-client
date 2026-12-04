import { isExternalWallet, useWallet } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { Cell, Navigation, Section, Switch } from '@telegram-apps/telegram-ui'
import { FilePenLine, Fingerprint, KeyRound, Layers, Wallet2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useSettingsItems } from '../model/useSettingsItems'
import { LanguageDrawer } from './LanguageDrawer'
import { SettingsIcon } from './SettingsIcon'

/** Settings, Telegram style: inset Sections of Cells (spec 005, skill templates "Settings"). */
export function AppSettingsItems() {
  const { isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const { authenticate } = useAuth()
  // A connected wallet has no phrase or key in the app (spec 007).
  const external = isExternalWallet(useWallet())

  const { t } = useTranslation()

  const header = (text: string) => <Section.Header className="[&_*]:!normal-case">{text}</Section.Header>

  return (
    <>
      {/* Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007). */}
      {!external && (
        <Section header={header(t('setting.section.tools', 'Tools'))}>
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon><Layers /></SettingsIcon>}
            after={<Navigation />}
            onClick={() => navigateForward(ROUTES.BATCH)}
          >
            {t('batch.list.title')}
          </Cell>
        </Section>
      )}

      <Section header={header(t('setting.section.general', 'General'))}>
        <LanguageDrawer />
        <Cell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon><Wallet2 /></SettingsIcon>}
          after={<Navigation />}
          onClick={() => navigateForward(ROUTES.WALLET_UPDATE)}
        >
          {t('setting.editWalletName')}
        </Cell>
      </Section>

      {/* A connected wallet has no phrase, key or passcode here (spec 007). */}
      {!external && (
        <Section
          header={header(t('setting.section.security', 'Security'))}
          footer={<Section.Footer><span className="text-ds-text-secondary">{t('setting.section.securityFooter', 'Anyone with your recovery phrase or private key controls your wallet. Never share them.')}</span></Section.Footer>}
        >
          {isTelegramRuntime() && (
            <Cell
              Component="label"
              before={<SettingsIcon><Fingerprint /></SettingsIcon>}
              after={<Switch checked={isBiometryEnabled} onChange={e => handleSwitchBiometry(e.target.checked)} />}
            >
              {t('setting.useBiometrics')}
            </Cell>
          )}
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon><FilePenLine /></SettingsIcon>}
            after={<Navigation />}
            onClick={() => authenticate({ redirectTo: ROUTES.BACKUP_MNEMONIC })}
          >
            {t('setting.backupMnemonic')}
          </Cell>
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon><KeyRound /></SettingsIcon>}
            after={<Navigation />}
            onClick={() => authenticate({ redirectTo: ROUTES.BACKUP_PRIVATE_KEY })}
          >
            {t('setting.backupPrivateKey')}
          </Cell>
        </Section>
      )}
    </>
  )
}
