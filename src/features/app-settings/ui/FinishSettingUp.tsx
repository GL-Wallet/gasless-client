import type { PropsWithClassname } from '@/shared/types/react'

import { Cell, Section } from '@/shared/ui/section'
import { Switch } from '@/shared/ui/switch'
import { Fingerprint } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { useSettingsItems } from '../model/useSettingsItems'

export function FinishSettingUp({ className }: PropsWithClassname) {
  const { isBiometryEnabled, handleSwitchBiometry } = useSettingsItems()

  const { t } = useTranslation()

  if (isBiometryEnabled)
    return null

  return (
    <Section header={t('setting.finishSettingUp')} className={className}>
      <Cell
        before={(
          <span className="flex size-8 items-center justify-center rounded-lg bg-ds-accent text-ds-on-accent">
            <Fingerprint className="size-5" />
          </span>
        )}
        title={t('setting.useBiometrics')}
        after={<Switch checked={isBiometryEnabled} onCheckedChange={handleSwitchBiometry} />}
      />
    </Section>
  )
}
