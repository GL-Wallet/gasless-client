import type { PropsWithClassname } from '@/shared/types/react'
import { useSettingsItems } from '@/features/app-settings/model/useSettingsItems'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { Cell, Navigation, Section, Switch } from '@telegram-apps/telegram-ui'
import { Fingerprint, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function IconTile({ children, tone = 'accent' }: { children: React.ReactNode, tone?: 'accent' | 'warning' }) {
  return (
    <span
      aria-hidden
      className={tone === 'accent'
        ? 'flex size-8 items-center justify-center rounded-lg bg-ds-accent text-ds-on-accent [&_svg]:size-5'
        : 'flex size-8 items-center justify-center rounded-lg bg-ds-warning-bg text-ds-warning [&_svg]:size-5'}
    >
      {children}
    </span>
  )
}

/**
 * "Finish setting up": recovery phrase backup (only for wallets created here
 * whose confirmation was not finished) and biometrics.
 */
export function HomeFinishSetup({
  backupPending,
  className,
}: PropsWithClassname<{ backupPending: boolean }>) {
  const { isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()
  const { t } = useTranslation()

  if (!backupPending && isBiometryEnabled)
    return null

  const rows = [
    backupPending && (
      <Cell
        key="backup"
        Component="button"
        type="button"
        className="w-full text-left"
        before={<IconTile tone="warning"><ShieldAlert /></IconTile>}
        subtitle={<span className="text-ds-text-secondary">{t('home.finishSetup.backup.description')}</span>}
        multiline
        after={<Navigation />}
        onClick={() => navigateForward(`${ROUTES.SEED_PHRASE}?from=home`)}
      >
        {t('home.finishSetup.backup.title')}
      </Cell>
    ),
    !isBiometryEnabled && (
      <Cell
        key="biometry"
        Component="label"
        before={<IconTile><Fingerprint /></IconTile>}
        after={<Switch checked={isBiometryEnabled} onChange={e => handleSwitchBiometry(e.target.checked)} />}
      >
        {t('setting.useBiometrics')}
      </Cell>
    ),
  ].filter(Boolean)

  return (
    <Section
      className={className}
      header={<Section.Header className="[&_*]:!normal-case">{t('home.finishSetup.title')}</Section.Header>}
    >
      {rows}
    </Section>
  )
}
