import { useUserStore } from '@/entities/user'
import { ROUTES } from '@/shared/constants/routes'
import {
  identifyUser,
  isAnalyticsEnabled,
  resetAnalytics,
  setAnalyticsContext,
  setRecordingAllowed,
  trackPageview,
} from '@/shared/lib/analytics'
import { getPlatform, getTelegramUser } from '@/shared/lib/telegram'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'wouter'

/** Screens where seed, private key or PIN can be on screen: replay is paused there. */
const SENSITIVE_ROUTES = new Set<string>([
  ROUTES.SEED_PHRASE,
  ROUTES.SEED_PHRASE_CONFIRMATION,
  ROUTES.WALLET_IMPORT,
  ROUTES.WALLET_UPDATE,
  ROUTES.WALLET_CUSTOMIZATION,
  ROUTES.BACKUP_MNEMONIC,
  ROUTES.BACKUP_PRIVATE_KEY,
  ROUTES.PASSCODE_STARTUP,
  ROUTES.PASSCODE_REQUEST,
  ROUTES.PASSCODE_SETUP,
  ROUTES.PASSCODE_UPDATE,
  ROUTES.CLOUD_STORAGE_DEBUG,
  // Social payments: check links are money (the key is on screen or in the input).
  ROUTES.CHECKS,
  ROUTES.CHECKS_NEW,
  ROUTES.CLAIM_CHECK,
])

function telegramPlatform(): string | undefined {
  const platform = getPlatform()
  return platform === 'unknown' ? undefined : platform
}

function AnalyticsBridgeInner() {
  const [location] = useLocation()
  // Launch params never change in a session.
  const [initData] = useState(() => ({ user: getTelegramUser() }))
  const userId = useUserStore(store => store.user?.id)
  const previousUserId = useRef<string | undefined>(undefined)

  useEffect(() => {
    setAnalyticsContext({ telegram_platform: telegramPlatform() })
  }, [])

  // Pageview on every wouter route change; replay paused on sensitive screens.
  useEffect(() => {
    setRecordingAllowed(!SENSITIVE_ROUTES.has(location))
    trackPageview()
  }, [location])

  // distinct_id = backend user id. Person props: telegram id, language, platform. Nothing else.
  useEffect(() => {
    if (userId) {
      identifyUser(userId, {
        telegram_id: initData?.user?.id,
        language: initData?.user?.languageCode,
        telegram_platform: telegramPlatform(),
      })
    }
    else if (previousUserId.current) {
      resetAnalytics()
    }
    previousUserId.current = userId
  }, [userId, initData?.user?.id, initData?.user?.languageCode])

  return null
}

export function AnalyticsBridge() {
  return isAnalyticsEnabled() ? <AnalyticsBridgeInner /> : null
}
