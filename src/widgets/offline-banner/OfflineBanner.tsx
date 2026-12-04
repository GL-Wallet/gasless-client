import { startConnectivityWatch, useConnectivity } from '@/shared/lib/net/connectivity'
import { WifiOff } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * One banner for the whole app while the device is offline or the server
 * cannot be reached. Data on screen may be stale; nothing is lost.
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
      // kit-exception: a top status pill that floats over every route (GLASS G: a glass Snackbar in Part 2)
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
      style={{ top: 'calc(var(--ds-safe-top, 0px) + var(--ds-content-safe-top, 0px) + 4px)' }}
    >
      <div className="flex items-center gap-2 glass rounded-pill px-3 py-1.5 text-[13px] font-medium text-ds-text">
        <WifiOff className="size-4 shrink-0" aria-hidden />
        <span>{offline ? t('network.offline', 'No internet connection') : t('network.unreachable', 'Can’t reach Gasless. Retrying…')}</span>
      </div>
    </div>
  )
}
