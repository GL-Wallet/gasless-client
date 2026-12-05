import type { PropsWithChildren } from 'react'
import { useEffect, useLayoutEffect } from 'react'
import { navigate, usePathname, useSearch } from 'wouter/use-browser-location'
import { useAppSettingsStore } from '@/entities/app-settings'

import { useWalletStore } from '@/entities/wallet'
import { PLAIN_PAGE_ROUTES, ROUTES } from '@/shared/constants/routes'
import { installEdgeSwipeBack } from '@/shared/lib/edge-swipe'
import { hasLeftWelcome } from '@/shared/lib/first-run'
import { goBack, goBackInteractive } from '@/shared/lib/motion'
import { isRootRoute, setBeforeBack } from '@/shared/lib/nav-stack'
import { backButton, hapticSelection, setBottomButtonColors, setChromeColors, settingsButton } from '@/shared/lib/telegram'
import { useTheme } from '@/shared/ui/theme-provider'

// Startup setup (main button hidden, settings button shown, vertical swipes
// off, expand, ready) moved to initTelegram() in src/shared/lib/telegram/init.ts.

function safeCall(fn: () => void) {
  try {
    fn()
  }
  catch {
    // Not in Telegram, or the client does not support the button.
  }
}

/**
 * Back everywhere (KEEP-LIST U13): every screen shows Telegram's BackButton
 * (and takes the iOS edge swipe) except the roots: the tabs, the app lock, the
 * first-run welcome and, while there is no wallet, the wallet chooser. A new
 * route gets Back by default. Where Back goes: goBack (motion.ts).
 */
function isBackButtonVisible(pathname: string, ctx: { hasWallet: boolean }): boolean {
  return !isRootRoute(pathname, ctx)
}

/**
 * Where the header settings control has nowhere to go: the passcode flow, and
 * the first-run welcome (shown only while no passcode exists). Hiding it there
 * means the welcome carries no dead control (onboarding: "the welcome never
 * renders a dead control or a dead link"); a connected wallet on any other
 * screen still reaches More, and so does the user once the passcode is set.
 */
const NO_SETTINGS_ROUTES: readonly string[] = [
  ROUTES.WALLET_SETUP,
  ROUTES.PASSCODE_SETUP,
  ROUTES.PASSCODE_STARTUP,
  ROUTES.PASSCODE_REQUEST,
]

export function MiniAppConfig(props: PropsWithChildren) {
  const pathname = usePathname()
  const search = useSearch()
  const { theme } = useTheme()

  // Header, background and bottom bar use Telegram's secondary_bg (the page
  // background, spec 005); native bottom buttons use Telegram's button colours.
  // Re-applied when the Telegram theme changes.
  const isPlain = PLAIN_PAGE_ROUTES.includes(pathname)
  // Before paint (and inside the view transition's flushSync), so the new page
  // never shows one frame on the other background.
  useLayoutEffect(() => {
    const root = document.documentElement
    if (isPlain)
      root.dataset.pageBg = 'plain'
    else
      delete root.dataset.pageBg
  }, [isPlain])

  // iOS edge swipe back: wherever the Telegram BackButton shows (never on tab roots).
  useEffect(() => installEdgeSwipeBack({
    enabled: () => isBackButtonVisible(window.location.pathname, { hasWallet: useWalletStore.getState().addresses.length > 0 }),
    onBack: goBackInteractive,
    onCommit: hapticSelection,
  }), [])

  // Layout effect: the Telegram header takes the new page's colour in the same frame as
  // the page (owner bug: the header "jumps" when a page opens).
  useLayoutEffect(() => {
    setChromeColors(isPlain ? 'bg_color' : 'secondary_bg_color')
    setBottomButtonColors()
  }, [theme, isPlain])

  const hasWallet = useWalletStore(store => store.addresses.length > 0)
  useEffect(() => {
    safeCall(() => (isBackButtonVisible(pathname, { hasWallet }) ? backButton.show() : backButton.hide()))

    let off: VoidFunction | undefined
    safeCall(() => {
      off = backButton.onClick(() => {
        goBack()
      })
    })
    return () => off?.()
  }, [pathname, search, hasWallet])

  // First run, no wallet yet: Back to "/" shows the welcome again, not the
  // wallet chooser "/" would redirect to.
  useEffect(() => setBeforeBack((to) => {
    const path = to.split(/[?#]/)[0]
    if (path === ROUTES.HOME && hasLeftWelcome() && !useWalletStore.getState().addresses.length)
      useAppSettingsStore.getState().updateSettings({ isNewest: true })
  }), [])

  // The header settings control is Telegram's own and is mounted at startup
  // (init.ts). Hidden where a tap could not open settings — the welcome, before
  // any passcode exists — and brought back on every screen that can, so nothing
  // is left shown and inert.
  const showsSettings = !NO_SETTINGS_ROUTES.includes(pathname)
  useEffect(() => {
    safeCall(() => (showsSettings ? settingsButton.show() : settingsButton.hide()))
  }, [showsSettings])

  useEffect(() => {
    const handleClick = () => {
      // Not gated on a passcode: a connected (TronLink / WalletConnect) session has none, and
      // the button must never be shown and do nothing (spec native-sdk, that scenario).
      navigate(ROUTES.APP_SETTINGS, { state: { path: ROUTES.HOME } })
    }
    let off: VoidFunction | undefined
    safeCall(() => {
      off = settingsButton.onClick(handleClick)
    })
    // 1.x never removed this listener, so handlers piled up per route change.
    return () => off?.()
  }, [])

  return props.children
}
