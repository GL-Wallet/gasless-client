import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { backDepth } from '@/shared/lib/nav-stack'

/**
 * "Done" after a deposit: back to the page Receive was opened from. `depth` is
 * how many history entries lie between it and the address page (2 when the
 * method hub page sits between). Returning to the setup checklist adds
 * `step=deposit`, so its gauge sweeps up and the step lands with its check.
 * Without a known origin (a deep link) it goes Home.
 */
export function returnToOrigin(back: string | null, depth: 1 | 2) {
  const toChecklist = !!back && back.startsWith(ROUTES.SETUP_CHECKLIST)
  // In-app entries only (history.length counts entries from before a reload
  // and never grows on replace, U13).
  if (back && backDepth() >= depth) {
    if (toChecklist) {
      const onPop = () => {
        window.removeEventListener('popstate', onPop)
        const url = new URL(window.location.href)
        if (!url.pathname.startsWith(ROUTES.SETUP_CHECKLIST))
          return
        url.searchParams.set('step', 'deposit')
        window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }
      window.addEventListener('popstate', onPop)
    }
    window.history.go(-depth)
    return
  }
  navigateForward(back ?? ROUTES.HOME)
}
