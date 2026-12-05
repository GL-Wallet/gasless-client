import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { Avatar } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { supportsViewTransitions } from '@/shared/lib/motion'
import { coinTransitionName, TOKENS } from '../model'

const VT = supportsViewTransitions()

/**
 * The coin icon that morphs from the Home asset row into the asset page hero
 * (keep-list M1). With the View Transitions API: `view-transition-name`
 * (navigateForward runs startViewTransition). Without it (older WebViews,
 * Firefox before 144): a motion `layoutId` shared element does the same move.
 */
export function CoinIcon({ token, size }: { token: AVAILABLE_TOKENS, size: 40 | 56 }) {
  const name = coinTransitionName(token)
  // 40: Home asset row (Walt list avatar); 56: asset detail hero (ref-32). TGUI has no 56 size.
  const avatar = <Avatar size={size === 56 ? 48 : 40} className={size === 56 ? 'walt-coin-56' : undefined} src={TOKENS[token].icon} alt="" style={VT ? name : undefined} data-coin={name.viewTransitionName} />
  if (VT)
    return avatar
  return (
    <m.div layoutId={name.viewTransitionName} className="rounded-full" data-coin-layout={name.viewTransitionName}>
      {avatar}
    </m.div>
  )
}
