import { receivePath } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { InsetSection } from '@/shared/ui/walt'
import { Avatar, Caption, Cell } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

const TOKENS = [
  { token: 'USDT', icon: '/icons/usdt.png' },
  { token: 'TRX', icon: '/icons/tron.png' },
] as const

/**
 * Walt ref-12 "Choose token to deposit": a one-line note card on top, then the
 * tokens as plain cells (40 pt icon, symbol). Both live on TRON (TRC-20), so the
 * network step (ref-13) is folded into the note.
 */
export function ReceiveTokenPage() {
  const { t } = useTranslation()
  return (
    <div className="flex w-full flex-col gap-4 pt-4 [&>*]:shrink-0">
      {/* Walt ref-12/13: one 14 pt line in a 40 pt card. */}
      <div className="walt-card flex min-h-10 items-center px-4">
        <Caption level="1" Component="p" className="walt-note">
          {t('receive.token.noteShort', 'Deposits on TRON (TRC-20) only')}
        </Caption>
      </div>
      <InsetSection className="walt-header-17 walt-row-58" header={t('receive.token.title', 'Choose token to deposit')}>
        {TOKENS.map(tk => (
          <Cell
            key={tk.token}
            Component="button"
            type="button"
            className="w-full text-left"
            before={<Avatar size={40} src={tk.icon} alt="" />}
            onClick={() => {
              hapticSelection()
              navigateForward(receivePath('home', { token: tk.token }))
            }}
          >
            {tk.token}
          </Cell>
        ))}
      </InsetSection>
    </div>
  )
}
