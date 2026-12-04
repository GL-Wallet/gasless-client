import type { PropsWithChildren } from 'react'
import { useAuth } from '@/kernel/auth'

import { ROUTES } from '@/shared/constants/routes'
import { setBottomButtonColors, setChromeColors } from '@/shared/lib/telegram'
import { useTheme } from '@/shared/ui/theme-provider'
import { backButton, settingsButton } from '@tma.js/sdk-react'
import { useEffect } from 'react'
import { navigate, usePathname } from 'wouter/use-browser-location'

// Startup setup (main button hidden, settings button shown, vertical swipes
// off, expand, ready) moved to initTelegram() in src/shared/lib/telegram/init.ts.
const Config = {
  COLOR: { light: '#ffffff', dark: '#000000' },
} as const

const BackButtonVisibleConfig: Record<ROUTES, boolean> = {
  [ROUTES.HOME]: false,
  [ROUTES.APP_SETTINGS]: true,
  [ROUTES.WALLET_IMPORT]: true,
  [ROUTES.WALLET_SETUP]: false,
  [ROUTES.WALLET_UPDATE]: true,
  [ROUTES.WALLET_CUSTOMIZATION]: true,
  [ROUTES.WALLET_CREATION_SUCCESS]: false,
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
  [ROUTES.REFERRAL]: true,
  [ROUTES.BACKUP_MNEMONIC]: true,
  [ROUTES.BACKUP_PRIVATE_KEY]: true,
  [ROUTES.CLOUD_STORAGE_DEBUG]: true,
  [ROUTES.BATCH]: true,
  [ROUTES.BATCH_PARAMS]: true,
  [ROUTES.CREATE_BATCH]: true,
  [ROUTES.UPDATE_BATCH]: true,
  [ROUTES.PREPARE_BATCH]: true,
  [ROUTES.UPDATE_BATCH_PARAMS]: true,
}

function safeCall(fn: () => void) {
  try {
    fn()
  }
  catch {
    // Not in Telegram, or the client does not support the button.
  }
}

function isBackButtonVisible(pathname: string): boolean {
  return BackButtonVisibleConfig[pathname as ROUTES]
    || pathname
      .split('/')
      .some(path => BackButtonVisibleConfig[`/${path}` as ROUTES])
}

export function MiniAppConfig(props: PropsWithChildren) {
  const pathname = usePathname()
  const { theme } = useTheme()
  const { passcode } = useAuth()

  // Header, background and bottom bar follow the app surface (black/white),
  // which follows Telegram's theme unless the user picked one (ThemeProvider).
  useEffect(() => {
    const scheme = theme === 'light' ? 'light' : 'dark'
    setChromeColors(Config.COLOR[scheme])
    setBottomButtonColors(scheme)
  }, [theme])

  useEffect(() => {
    const handleClick = () => {
      const path = window.history.state?.path

      if (path) {
        return navigate(path)
      }

      if (window.history.length > 1) {
        window.history.back()
      }
    }

    safeCall(() => (isBackButtonVisible(pathname) ? backButton.show() : backButton.hide()))

    let off: VoidFunction | undefined
    safeCall(() => {
      off = backButton.onClick(handleClick)
    })
    return () => off?.()
  }, [pathname])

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
