import type { PropsWithChildren } from 'react'
import { useAppSettingsStore } from '@/entities/app-settings'

import { useUserStore } from '@/entities/user'
import { useWalletStore } from '@/entities/wallet'
import { SplashPage } from '@/pages/(app)/(splash)/SplashPage'
import { getStartParam, getTelegramUser } from '@/shared/lib/telegram'
import { handleNewRelease } from '@/shared/utils/handleNewRelease'
import { useEffect, useState } from 'react'

export function Loaders(props: PropsWithChildren) {
  const [isLoading, setIsLoading] = useState(true)
  // 1.x useInitData() -> read once from launch params (they never change in a session).
  const [initData] = useState(() => ({ user: getTelegramUser(), startParam: getStartParam() }))

  const userLoader = useUserStore(store => store.loadUser)
  const walletLoader = useWalletStore(store => store.loadWallets)
  const settingsLoader = useAppSettingsStore(store => store.loadSettings)

  useEffect(() => {
    if (!initData?.user)
      return
    // This is where your store loaders are located
    Promise.all([
      userLoader(initData.user, initData?.startParam),
      walletLoader(),
      settingsLoader(),
      handleNewRelease(),
    ]).then(() => setIsLoading(false))
  }, [initData, settingsLoader, userLoader, walletLoader])

  if (isLoading)
    return <SplashPage />

  return props.children
}
