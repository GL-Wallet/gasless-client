import type { Wallet } from '@/entities/wallet'
import type { ReactNode } from 'react'
import { isExternalWallet, useWallet } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { useWalletSetupEntry } from '@/features/wallet-setup/model/setupStatus'
import { shortAddress } from '@/features/wallet-switcher/model/walletId'
import { walletHue } from '@/features/wallet-switcher/ui/WalletAvatar'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { getTelegramUser, hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { Avatar, Subheadline, Tappable, Text, Title } from '@telegram-apps/telegram-ui'
import { CircleAlert, CircleCheck, Copy, Link2, Lock } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

function rise(delay: number) {
  return {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { ...SPRING.layout, delay },
  }
}

interface Chip { tone: 'success' | 'warning' | 'neutral', icon: ReactNode, label: string, go?: string, testId: string }

function StatusChip({ chip }: { chip: Chip }) {
  const body = (
    <>
      {chip.icon}
      <Subheadline level="1" weight="2">{chip.label}</Subheadline>
    </>
  )
  if (!chip.go)
    return <span className={`ml-chip ml-chip--${chip.tone}`} data-testid={chip.testId}>{body}</span>
  return (
    <Tappable
      Component="button"
      type="button"
      className={`ml-chip ml-chip--${chip.tone}`}
      onClick={() => {
        hapticSelection()
        navigateForward(chip.go!)
      }}
      data-testid={chip.testId}
    >
      {body}
    </Tappable>
  )
}

/**
 * More header (Walt ref-37 + Telegram Settings): an 80 avatar (the Telegram
 * photo, else the first letter on the wallet's colour) on the ambient glow, the
 * name and @username, the short address in a pill (tap copies), then the
 * status chips: backed up, or "Back up your phrase" (tap backs it up), and the
 * passcode; a connected wallet shows its wallet app instead.
 */
export function ProfileHeader() {
  const { t } = useTranslation()
  const wallet = useWallet() as Wallet
  const [user] = useState(getTelegramUser)
  const { copy } = useCopyToClipboard()
  const { entry } = useWalletSetupEntry(wallet.address)
  const external = isExternalWallet(wallet)
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || wallet.name || ''
  const letter = (name.trim()[0] ?? 'G').toUpperCase()
  const h = walletHue(wallet.address)

  const copyAddress = () => {
    void copy(wallet.address, 2500)
    hapticNotify('success')
    toast(t('receive.page.copiedToastWalt', 'Address copied to clipboard.'), {
      id: 'address-copied',
      icon: <Copy className="size-6 shrink-0" aria-hidden />,
      className: 'walt-toast',
    })
  }

  const chips: Chip[] = external
    ? [{ tone: 'neutral', icon: <Link2 aria-hidden />, label: t('more.profile.connected', { defaultValue: 'Connected · {{wallet}}', wallet: walletKindLabel(wallet) }), testId: 'more-profile-backup' }]
    : [
        entry?.backup === 'pending'
          ? { tone: 'warning', icon: <CircleAlert aria-hidden />, label: t('more.profile.backUpPhrase', 'Back up your phrase'), go: `${ROUTES.SEED_PHRASE}?from=home`, testId: 'more-profile-backup' }
          : { tone: 'success', icon: <CircleCheck aria-hidden />, label: t('more.profile.backedUp', 'Backed up'), testId: 'more-profile-backup' },
        // An in-app wallet cannot exist without its passcode (spec 007).
        { tone: 'neutral', icon: <Lock aria-hidden />, label: t('more.profile.passcodeOn', 'Passcode on'), go: ROUTES.SETTINGS_SECURITY, testId: 'more-profile-passcode' },
      ]

  return (
    <header className="ml-profile" data-testid="more-profile">
      <span aria-hidden className="ml-ambient" />
      <m.span
        className="ml-avatar"
        initial={{ scale: 0.82, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={SPRING.pop}
      >
        <Avatar
          size={96}
          src={user?.photoUrl}
          acronym={letter}
          className="!size-[80px] !font-semibold [&_*]:!text-white"
          // Generated per address, so it cannot be a token. White text on it stays >= 3:1.
          style={user?.photoUrl ? undefined : { background: `linear-gradient(135deg, hsl(${h} 62% 52%), hsl(${(h + 40) % 360} 66% 38%))` }}
        />
      </m.span>
      <m.div className="flex flex-col items-center" {...rise(0.04)}>
        <Title level="2" weight="1" Component="h1" className="text-ds-text">{name}</Title>
        {user?.username && <Text className="text-ds-text-secondary">{`@${user.username}`}</Text>}
      </m.div>
      <m.div {...rise(0.08)}>
        <Tappable
          Component="button"
          type="button"
          className="ml-chip glass--thin"
          aria-label={t('more.profile.copyA11y', { defaultValue: 'Copy address {{address}}', address: wallet.address })}
          onClick={copyAddress}
          data-testid="more-profile-address"
        >
          <Subheadline level="1" weight="2" className="tabular">{shortAddress(wallet.address)}</Subheadline>
          <Copy aria-hidden />
        </Tappable>
      </m.div>
      <m.div className="ml-chips" {...rise(0.12)}>
        {chips.map(c => <StatusChip key={c.testId} chip={c} />)}
      </m.div>
    </header>
  )
}
