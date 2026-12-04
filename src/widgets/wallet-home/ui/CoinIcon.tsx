import type { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { supportsViewTransitions } from '@/shared/lib/motion'
import { Avatar } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { coinTransitionName, TOKENS } from '../model'

const VT = supportsViewTransitions()

/**
 * The coin icon that morphs from the Home asset row into the asset page hero
 * (keep-list M1). With the View Transitions API: `view-transition-name`
 * (navigateForward runs startViewTransition). Without it (older WebViews,
 * Firefox before 144): a motion `layoutId` shared element does the same move.
 */
export function CoinIcon({ token, size }: { token: AVAILABLE_TOKENS, size: 48 | 96 }) {
  const name = coinTransitionName(token)
  const avatar = <Avatar size={size} src={TOKENS[token].icon} alt="" style={VT ? name : undefined} data-coin={name.viewTransitionName} />
  if (VT)
    return avatar
  return (
    <m.div layoutId={name.viewTransitionName} className="rounded-full" data-coin-layout={name.viewTransitionName}>
      {avatar}
    </m.div>
  )
}
