import type { Appearance } from '@/shared/ui/theme-provider'
import { hapticSelection } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { useTheme } from '@/shared/ui/theme-provider'
import { InsetSection } from '@/shared/ui/walt'
import { Cell } from '@telegram-apps/telegram-ui'
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function useAppearanceLabels(): Record<Appearance, string> {
  const { t } = useTranslation()
  return {
    system: t('more.appearance.system', 'System'),
    light: t('more.appearance.light', 'Light'),
    dark: t('more.appearance.dark', 'Dark'),
  }
}

/**
 * Appearance picker (More ▸ General settings): System (follows Telegram, the
 * default), Light, Dark. A choice applies at once with a 200 ms crossfade and a
 * selection haptic, and is saved (CloudStorage + local mirror).
 */
export function AppearanceSheet({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation()
  const { appearance, setAppearance } = useTheme()
  const labels = useAppearanceLabels()

  const choose = (choice: Appearance) => {
    if (choice === appearance)
      return
    hapticSelection()
    setAppearance(choice)
  }

  return (
    <FloatingSheet className="!bg-ds-bg" open={open} onOpenChange={onOpenChange} title={t('more.appearance.title', 'Appearance')}>
      <div className="px-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
        <InsetSection footer={t('more.appearance.footer', 'System follows your Telegram theme.')}>
          {(['system', 'light', 'dark'] as const).map(choice => (
            <Cell
              key={choice}
              Component="button"
              type="button"
              className="w-full text-left"
              aria-pressed={appearance === choice}
              data-appearance={choice}
              after={appearance === choice ? <Check className="size-[22px] text-ds-link" strokeWidth={2.5} aria-hidden /> : null}
              onClick={() => choose(choice)}
            >
              {labels[choice]}
            </Cell>
          ))}
        </InsetSection>
      </div>
    </FloatingSheet>
  )
}
