import type { CSSProperties, PropsWithChildren } from 'react'
import { useEffect } from 'react'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { cn } from '@/shared/lib/utils'
import { StagingBadge } from '@/shared/ui/staging-badge'

// Device safe area + Telegram's own UI (fullscreen header) from viewport.bindCssVars()
// (spec 004). Each var is 0px outside Telegram and on clients before Bot API 8.0.
function inset(side: 'left' | 'right') {
  return `(var(--tg-viewport-safe-area-inset-${side}, 0px) + var(--tg-viewport-content-safe-area-inset-${side}, 0px))`
}

// Top/bottom use the design tokens (--ds-safe-*, tokens.css), which also honour env().
const safeAreaPadding: CSSProperties = {
  paddingTop: 'calc(var(--ds-safe-top) + var(--ds-content-safe-top) + 12px)',
  // --ds-tabbar-space / --ds-bottom-actions-space: set by the tab bar and the
  // BottomActions bar while they are on screen (the bar's height includes the safe area).
  paddingBottom: 'calc(var(--ds-safe-bottom) + 24px + var(--ds-tabbar-space, 0px) + var(--ds-bottom-actions-space, 0px))',
  paddingLeft: `calc(1rem + ${inset('left')})`,
  paddingRight: `calc(1rem + ${inset('right')})`,
}

/**
 * Page frame on the design tokens (spec 005): Telegram's secondary background,
 * 16 px side insets like Telegram's own lists, safe areas in fullscreen.
 */
export function MainLayout(props: PropsWithChildren) {
  // Plain web (spec 015): a phone-width column centred on wide screens; sheets
  // follow it (globals.css, html[data-runtime="web"]).
  const web = !isTelegramRuntime()
  useEffect(() => {
    document.documentElement.dataset.runtime = web ? 'web' : 'telegram'
  }, [web])

  return (
    <>
      {/* kit-exception: the page colour behind every route (not an overlay) */}
      <div className="fixed inset-0 -z-10 bg-ds-bg" />

      <main className={cn('relative flex min-h-svh w-full text-ds-text', web && 'mx-auto max-w-[480px]')} style={safeAreaPadding}>
        {props.children}
      </main>
      <StagingBadge />
    </>
  )
}
