import type { PropsWithChildren } from 'react'

/**
 * Page frame on the design tokens (spec 005): Telegram's secondary background,
 * 16 px side insets like Telegram's own lists, safe areas in fullscreen.
 */
export function MainLayout(props: PropsWithChildren) {
  return (
    <>
      <div className="fixed inset-0 -z-10 bg-ds-bg" />

      <main className="relative flex min-h-svh min-w-svw px-4 pb-[calc(var(--ds-safe-bottom)+24px)] pt-[calc(var(--ds-safe-top)+var(--ds-content-safe-top)+12px)] text-ds-text">
        {props.children}
      </main>
    </>
  )
}
