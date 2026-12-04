/**
 * Telegram theme adapter (spec 005). The only place that ties the design tokens
 * to the SDK: it binds Telegram theme params to plain CSS variables
 * (--tg-theme-*-color) and toggles the `dark` class. Tokens in
 * src/app/_styles/tokens.css read only those variables.
 *
 * SDK 3 (@tma.js/sdk-react) replacement for this file:
 *   themeParams.mount(); themeParams.bindCssVars(); await viewport.mount(); viewport.bindCssVars()
 *   isDark = themeParams.isDark()
 *   platform = retrieveLaunchParams().tgWebAppPlatform
 */
import { bindThemeParamsCSSVars, retrieveLaunchParams, useThemeParamsRaw } from '@telegram-apps/sdk-react'
import { useEffect, useState } from 'react'

export type ColorScheme = 'light' | 'dark'

function systemScheme(): ColorScheme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Binds Telegram theme CSS variables and returns the active colour scheme. */
export function useTelegramColorScheme(): ColorScheme {
  // Raw variant: outside Telegram (no launch params) it reports an error instead of throwing.
  const { result: themeParams } = useThemeParamsRaw()
  const [scheme, setScheme] = useState<ColorScheme>(() =>
    themeParams ? (themeParams.isDark ? 'dark' : 'light') : systemScheme(),
  )

  useEffect(() => {
    if (!themeParams) {
      const media = window.matchMedia?.('(prefers-color-scheme: dark)')
      const onChange = () => setScheme(systemScheme())
      media?.addEventListener('change', onChange)
      return () => media?.removeEventListener('change', onChange)
    }

    const unbind = bindThemeParamsCSSVars(themeParams)
    const update = () => setScheme(themeParams.isDark ? 'dark' : 'light')
    update()
    const off = themeParams.on('change', update)
    return () => {
      off()
      unbind()
    }
  }, [themeParams])

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(scheme)
    root.style.colorScheme = scheme
  }, [scheme])

  return scheme
}

/** TGUI platform: iOS look on iOS/macOS clients, Material-like "base" elsewhere. */
export function getTelegramPlatform(): 'ios' | 'base' {
  try {
    const { platform } = retrieveLaunchParams()
    return platform === 'ios' || platform === 'macos' ? 'ios' : 'base'
  }
  catch {
    return /iphone|ipad|mac os/i.test(navigator.userAgent) ? 'ios' : 'base'
  }
}
