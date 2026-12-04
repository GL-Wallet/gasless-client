import type { ReactNode } from 'react'
import { useUser } from '@/entities/user'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { useReferralSummary } from '@/features/referral/model/useReferralSummary'
import { sendPath } from '@/features/wallet-actions/transfer/model/useRecipients'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, scanQrCode } from '@/shared/lib/telegram'
import { Caption, Tappable } from '@telegram-apps/telegram-ui'
import { ArrowDown, Gift, Layers, ScanLine } from 'lucide-react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

function Tile({ icon, color, label, value, onClick, testId }: { icon: ReactNode, color: string, label: string, value?: string, onClick: () => void, testId: string }) {
  return (
    <Tappable
      Component="button"
      type="button"
      className="ml-tile"
      onClick={() => {
        hapticImpact('light')
        onClick()
      }}
      data-testid={testId}
    >
      <span aria-hidden className="ml-tile__icon" style={{ background: color }}>{icon}</span>
      <Caption level="1" weight="2" className="ml-tile__label">{label}</Caption>
      {value && <Caption level="1" className="ml-tile__value tabular">{value}</Caption>}
    </Tappable>
  )
}

/**
 * More quick tiles (Walt hub style): four shortcuts in one card under the
 * profile. Receive opens the method hub, Rewards shows the unclaimed TRX, Payroll
 * (in-app wallets only), Scan QR reads a TRON address into Send.
 */
export function QuickTiles() {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const user = useUser()
  const reward = useReferralSummary(user?.id).reward.data
  const external = isExternalWallet(wallet)

  const scan = async () => {
    try {
      const text = await scanQrCode(t('send.scan.hint', 'Scan a TRON address'))
      if (text)
        navigateForward(sendPath({ to: text }))
    }
    catch {
      toast.error(t('send.scan.unavailable', 'The scanner is not available here. Paste the address instead.'))
    }
  }

  return (
    <div className="ml-tiles" data-testid="more-tiles">
      <Tile testId="tile-receive" color="var(--ds-tile-green)" icon={<ArrowDown />} label={t('more.tiles.receive', 'Receive')} onClick={() => navigateForward(receivePath('home'))} />
      <Tile
        testId="tile-rewards"
        color="var(--ds-tile-orange)"
        icon={<Gift />}
        label={t('more.tiles.rewards', 'Rewards')}
        value={reward ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(reward)} TRX` : undefined}
        onClick={() => navigateForward(ROUTES.REFERRAL)}
      />
      {!external && <Tile testId="tile-payroll" color="var(--ds-tile-indigo)" icon={<Layers />} label={t('more.tiles.payroll', 'Payroll')} onClick={() => navigateForward(ROUTES.BATCH)} />}
      <Tile testId="tile-scan" color="var(--ds-tile-blue)" icon={<ScanLine />} label={t('more.tiles.scan', 'Scan QR')} onClick={() => void scan()} />
    </div>
  )
}
