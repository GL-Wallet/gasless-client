import { startConnectivityWatch, useConnectivity } from '@/shared/lib/net/connectivity'
import { WifiOff } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * One status for the whole app while the device is offline or the server
 * cannot be reached (GLASS G: a glass toast pill).
 * It floats at the bottom, above the tab bar or the screen's pills, so it never
 * covers a title or the balance. Data on screen may be stale; nothing is lost.
 */
export function OfflineBanner() {
  const { t } = useTranslation()
  const { offline, unreachable } = useConnectivity()
  useEffect(startConnectivityWatch, [])
  if (!offline && !unreachable)
    return null
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-banner"
      // kit-exception: a status pill that floats over every route (TGUI Snackbar is dismissible and times out; this one stays while offline)
      className="ds-offline-pill pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
      style={{ bottom: 'calc(var(--ds-safe-bottom, 0px) + var(--ds-tabbar-space, 0px) + var(--ds-bottom-actions-space, 0px) + 20px)' }}
    >
      {/* kit-exception: rendered outside TGUI's AppRoot (next to the crash fallback), so no TGUI Typography */}
      <div className="glass flex h-12 items-center gap-2.5 rounded-pill pl-4 pr-5 text-[15px] font-medium text-ds-text">
        {/* An icon, not the sticker: offline, the sticker image may not load. */}
        <WifiOff className="size-5 shrink-0 text-ds-text-secondary" aria-hidden />
        <span>{offline ? t('network.offline', 'No internet connection') : t('network.unreachable', 'Can’t reach Gasless. Retrying…')}</span>
      </div>
    </div>
  )
}
