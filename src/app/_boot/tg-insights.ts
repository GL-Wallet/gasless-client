/**
 * Telegram Analytics, loaded so that it can never take the app down.
 *
 * Ad and tracking blockers (Firefox Enhanced Tracking Protection, uBlock) block
 * any script whose name matches "analytics". A static import of
 * @telegram-apps/analytics then fails the whole module graph and the Mini App
 * shows a white screen. So the SDK is loaded with a dynamic import after the
 * first render, fire-and-forget; a rejected import or a throwing init is
 * logged and ignored.
 *
 * No path aliases here: the unit test runs this file directly with node --test.
 */
interface TelegramAnalyticsSdk {
  init: (options: { token: string, appName: string }) => unknown
}

type Loader = () => Promise<{ default: TelegramAnalyticsSdk }>

/** Resolves true when the SDK loaded and init ran, false otherwise. Never rejects. */
export async function initTelegramAnalytics(
  token: string | undefined,
  load: Loader = () => import('@telegram-apps/analytics') as Promise<{ default: TelegramAnalyticsSdk }>,
): Promise<boolean> {
  // No token (local browser mode): init would throw "Token is not provided".
  if (!token)
    return false
  try {
    const { default: sdk } = await load()
    sdk.init({ token, appName: 'gasless_wallet' })
    return true
  }
  catch (error) {
    console.warn('[analytics] Telegram Analytics unavailable (blocked or failed); the app runs without it', error)
    return false
  }
}
