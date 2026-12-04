import type { CSSProperties, PropsWithChildren } from 'react'

// Device safe area + Telegram's own UI (fullscreen header) from viewport.bindCssVars()
// (spec 004). Each var is 0px outside Telegram and on clients before Bot API 8.0.
function inset(side: 'top' | 'bottom' | 'left' | 'right') {
  return `(var(--tg-viewport-safe-area-inset-${side}, 0px) + var(--tg-viewport-content-safe-area-inset-${side}, 0px))`
}

const safeAreaPadding: CSSProperties = {
  paddingTop: `calc(1rem + ${inset('top')})`,
  paddingBottom: `calc(2rem + ${inset('bottom')})`,
  paddingLeft: `calc(1.5rem + ${inset('left')})`,
  paddingRight: `calc(1.5rem + ${inset('right')})`,
}

export function MainLayout(props: PropsWithChildren) {
  return (
    <>
      <div className="fixed left-0 top-0 -z-10 h-full w-full">
        <div className="relative h-full w-full dark:bg-black">
          <div className="hidden dark:block absolute left-0 right-0 top-0 h-[1200px] w-[900px] rounded-full bg-[radial-gradient(circle_400px_at_50%_400px,#fbfbfb45,#000)]"></div>
        </div>
      </div>

      <main className="flex relative min-h-svh min-w-svw" style={safeAreaPadding}>
        {props.children}
      </main>
    </>
  )
}
