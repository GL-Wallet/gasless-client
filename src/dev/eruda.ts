/**
 * Dev-only in-app console (eruda). Telegram mobile webviews have no devtools
 * unless WebView debugging is enabled, so in tunnel mode (`--mode browser`
 * opened from real Telegram) eruda loads automatically. Anywhere else, add
 * `?eruda` to the URL. Classic `npm run dev` never auto-loads it, because that
 * mode may point at a real backend and eruda shows storage and request headers.
 * Never loaded in production builds (guarded by import.meta.env.DEV in main.tsx).
 */
export async function maybeLoadEruda() {
  const inRealTelegram = !window.__GASLESS_TMA_MOCKED__
    && (Boolean(window.TelegramWebviewProxy) || window.location.hash.includes('tgWebAppData'))
  const auto = import.meta.env.MODE === 'browser' && inRealTelegram
  const forced = new URLSearchParams(window.location.search).has('eruda')
  if (!auto && !forced)
    return
  const { default: eruda } = await import('eruda')
  eruda.init()
}
