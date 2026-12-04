import { Wordmark } from '@/shared/ui/logo/wordmark'
import { memo } from 'react'

/**
 * Startup screen while the stores load: the whole Gasless lockup, centred on
 * the page colour (never cropped, never a blank page). The welcome or Home
 * replaces it with the 160 ms page crossfade.
 */
export const SplashPage = memo(() => {
  return (
    <div aria-busy="true" className="flex flex-1 flex-col items-center justify-center text-ds-text">
      <Wordmark size={36} title="Gasless" className="opacity-90" />
    </div>
  )
})
