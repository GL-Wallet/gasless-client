import type { PropsWithChildren } from 'react'
import { useAuth } from '@/kernel/auth'

import { PLAIN_PAGE_ROUTES, ROUTES } from '@/shared/constants/routes'
import { installEdgeSwipeBack } from '@/shared/lib/edge-swipe'
import { goBack, goBackInteractive } from '@/shared/lib/motion'
import { backButton, hapticSelection, setBottomButtonColors, setChromeColors, settingsButton } from '@/shared/lib/telegram'
import { useTheme } from '@/shared/ui/theme-provider'
import { useEffect, useLayoutEffect } from 'react'
import { navigate, usePathname, useSearch } from 'wouter/use-browser-location'

// Startup setup (main button hidden, settings button shown, vertical swipes
// off, expand, ready) moved to initTelegram() in src/shared/lib/telegram/init.ts.

const BackButtonVisibleConfig: Record<ROUTES, boolean> = {
  [ROUTES.HOME]: false,
  [ROUTES.APP_SETTINGS]: false,
  [ROUTES.SETTINGS_LANGUAGE]: true,
  [ROUTES.SETTINGS_NOTIFICATIONS]: true,
  [ROUTES.SETTINGS_SECURITY]: true,
  [ROUTES.SETTINGS_CURRENCY]: true,
  [ROUTES.SETTINGS_WALLET]: true,
  [ROUTES.SETTINGS_WALLET_DETAIL]: true,
  [ROUTES.ACTIVITY]: false,
  [ROUTES.WALLET_IMPORT]: true,
  [ROUTES.RECEIVE]: true,
  [ROUTES.WALLET_SETUP]: false,
  [ROUTES.WALLET_UPDATE]: true,
  [ROUTES.WALLET_CUSTOMIZATION]: true,
  [ROUTES.WALLET_CREATION_SUCCESS]: false,
  [ROUTES.CONNECT_WALLET]: true,
  [ROUTES.SETUP_CHECKLIST]: false,
  [ROUTES.ADD_TO_HOME]: false,
  [ROUTES.SEED_PHRASE]: true,
  [ROUTES.SEED_PHRASE_CONFIRMATION]: false,
  [ROUTES.PASSCODE_STARTUP]: false,
  [ROUTES.PASSCODE_REQUEST]: true,
  [ROUTES.PASSCODE_SETUP]: true,
  [ROUTES.PASSCODE_UPDATE]: true,
  [ROUTES.WALLET_TRANSFER]: true,
  [ROUTES.WALLET_EXCHANGE]: true,
  [ROUTES.WALLET_TRANSFER_PARAMS]: true,
  [ROUTES.TRANSACTION]: true,
  [ROUTES.TRANSACTION_PARAMS]: true,
  [ROUTES.TRANSACTIONS]: true,
  [ROUTES.TRANSACTIONS_PARAMS]: true,
  [ROUTES.TRANSACTION_RESULT]: false,
  [ROUTES.TRANSACTION_RESULT_PARAMS]: false,
  [ROUTES.TRANSACTION_IN_PROGRESS]: false,
  [ROUTES.REFERRAL]: false,
  [ROUTES.REFERRAL_FRIENDS]: true,
  [ROUTES.BACKUP_MNEMONIC]: true,
  [ROUTES.BACKUP_PRIVATE_KEY]: true,
  [ROUTES.CLOUD_STORAGE_DEBUG]: true,
  [ROUTES.BATCH]: true,
  [ROUTES.BATCH_PARAMS]: true,
  [ROUTES.CREATE_BATCH]: true,
  [ROUTES.UPDATE_BATCH]: true,
  [ROUTES.PREPARE_BATCH]: true,
  [ROUTES.UPDATE_BATCH_PARAMS]: true,
  [ROUTES.PAYMENT_REQUEST]: true,
  [ROUTES.CHECKS]: true,
  [ROUTES.CLAIM_CHECK]: true,
  [ROUTES.PAY_REQUEST_PARAMS]: true,
  [ROUTES.CHECKS_NEW]: true,
  [ROUTES.FIND_BY_USERNAME]: true,
}

function safeCall(fn: () => void) {
  try {
    fn()
  }
  catch {
    // Not in Telegram, or the client does not support the button.
  }
}

function isBackButtonVisible(pathname: string, search: string): boolean {
  // The post-setup Receive route doubles as the Receive page: from Home or an
  // asset it is a normal push and needs Back; right after setup it does not.
  if (pathname === ROUTES.WALLET_CREATION_SUCCESS) {
    const source = new URLSearchParams(search).get('source')
    return !!source && source !== 'post_create' && source !== 'post_import'
  }
  return BackButtonVisibleConfig[pathname as ROUTES]
    // More sub-pages, including a wallet's own page (/settings/wallet/:id).
    || pathname.startsWith('/settings/')
    || pathname
      .split('/')
      .some(path => BackButtonVisibleConfig[`/${path}` as ROUTES])
}

export function MiniAppConfig(props: PropsWithChildren) {
  const pathname = usePathname()
  const search = useSearch()
  const { theme } = useTheme()
  const { passcode } = useAuth()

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
    enabled: () => isBackButtonVisible(window.location.pathname, window.location.search),
    onBack: goBackInteractive,
    onCommit: hapticSelection,
  }), [])

  // Layout effect: the Telegram header takes the new page's colour in the same frame as
  // the page (owner bug: the header "jumps" when a page opens).
  useLayoutEffect(() => {
    setChromeColors(isPlain ? 'bg_color' : 'secondary_bg_color')
    setBottomButtonColors()
  }, [theme, isPlain])

  useEffect(() => {
    const handleClick = () => {
      goBack()
    }

    safeCall(() => (isBackButtonVisible(pathname, search) ? backButton.show() : backButton.hide()))

    let off: VoidFunction | undefined
    safeCall(() => {
      off = backButton.onClick(handleClick)
    })
    return () => off?.()
  }, [pathname, search])

  useEffect(() => {
    const handleClick = () => {
      ![
        ROUTES.WALLET_SETUP,
        ROUTES.PASSCODE_SETUP,
        ROUTES.PASSCODE_STARTUP,
        ROUTES.PASSCODE_REQUEST,
      ].includes(pathname as ROUTES)
      && passcode
      && navigate(ROUTES.APP_SETTINGS, { state: { path: ROUTES.HOME } })
    }
    let off: VoidFunction | undefined
    safeCall(() => {
      off = settingsButton.onClick(handleClick)
    })
    // 1.x never removed this listener, so handlers piled up per route change.
    return () => off?.()
  }, [passcode, pathname])

  return props.children
}
