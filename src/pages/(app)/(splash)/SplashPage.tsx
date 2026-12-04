import { BOOT_SPLASH_HTML } from '@/shared/lib/boot-splash'
import { memo } from 'react'

/**
 * Startup screen while the stores load: the original GAS|LESS logo with a
 * few Telegram Stars around it. It is the pre-JS splash's own markup and CSS
 * (index.html, `.glb*`), rendered under that copy, which stays on top until
 * startup ends and then crossfades into the app (Loaders). So the hand-over
 * never moves a pixel, and a Retry shows the same screen. Static under
 * reduced motion.
 */
export const SplashPage = memo(() => (
  <div
    data-gl-splash
    aria-busy="true"
    aria-label="Gasless"
    className="glb"
    // Our own static index.html markup, read once at startup (shared/lib/boot-splash).
    // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
    dangerouslySetInnerHTML={{ __html: BOOT_SPLASH_HTML }}
  />
))
