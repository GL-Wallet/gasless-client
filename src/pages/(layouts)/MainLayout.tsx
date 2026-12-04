import type { CSSProperties, PropsWithChildren } from 'react'

// Device safe area + Telegram's own UI (fullscreen header) from viewport.bindCssVars()
// (spec 004). Each var is 0px outside Telegram and on clients before Bot API 8.0.
function inset(side: 'left' | 'right') {
  return `(var(--tg-viewport-safe-area-inset-${side}, 0px) + var(--tg-viewport-content-safe-area-inset-${side}, 0px))`
}

// Top/bottom use the design tokens (--ds-safe-*, tokens.css), which also honour env().
const safeAreaPadding: CSSProperties = {
  paddingTop: 'calc(var(--ds-safe-top) + var(--ds-content-safe-top) + 12px)',
  // --ds-tabbar-space: set by the tab bar while it is on screen.
  paddingBottom: 'calc(var(--ds-safe-bottom) + 24px + var(--ds-tabbar-space, 0px))',
  paddingLeft: `calc(1rem + ${inset('left')})`,
  paddingRight: `calc(1rem + ${inset('right')})`,
}

/**
 * Page frame on the design tokens (spec 005): Telegram's secondary background,
 * 16 px side insets like Telegram's own lists, safe areas in fullscreen.
 */
export function MainLayout(props: PropsWithChildren) {
  return (
    <>
      <div className="fixed inset-0 -z-10 bg-ds-bg" />

      <main className="relative flex min-h-svh min-w-svw text-ds-text" style={safeAreaPadding}>
        {props.children}
      </main>
    </>
  )
}
