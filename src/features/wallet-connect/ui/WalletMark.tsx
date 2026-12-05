import { Avatar } from '@telegram-apps/telegram-ui'
import { cn } from '@/shared/lib/utils'
import bitgetLogo from '../assets/bitget.svg'
import okxLogo from '../assets/okx.svg'
import tokenpocketLogo from '../assets/tokenpocket.svg'
import tronlinkLogo from '../assets/tronlink.png'

// Logos of the TRON wallets: the same icons their @tronweb3 adapters (MIT)
// already ship in this bundle. Wallets reached only via WalletConnect have no
// local artwork: a monogram in the brand colour tells the rows apart.
const LOGOS: Record<string, string> = {
  tronlink: tronlinkLogo,
  tokenpocket: tokenpocketLogo,
  okx: okxLogo,
  bitget: bitgetLogo,
}

const MARKS: Record<string, { bg: string, letter: string }> = {
  trust: { bg: '#0500ff', letter: 'T' },
  safepal: { bg: '#4a21ef', letter: 'S' },
}

/** A wallet app's mark (spec 015): TGUI Avatar with its logo, else a monogram, 40 px. */
export function WalletMark({ id, className }: { id: string, className?: string }) {
  const logo = LOGOS[id]
  if (logo)
    // --ds-on-hero is the app's fixed white (tokens.css, both themes): a quiet zone under
    // an optional transparent logo, and it survives a portal outside AppRoot.
    return <Avatar aria-hidden size={40} src={logo} className={cn('shrink-0 bg-ds-on-hero', className)} />
  const mark = MARKS[id] ?? { bg: 'var(--ds-accent)', letter: id.slice(0, 1).toUpperCase() }
  return (
    <Avatar
      aria-hidden
      size={40}
      acronym={mark.letter}
      className={cn('shrink-0 !font-semibold tracking-tight [&_*]:!text-ds-on-hero', className)}
      style={{ background: mark.bg, color: 'var(--ds-on-hero)' }}
    />
  )
}
