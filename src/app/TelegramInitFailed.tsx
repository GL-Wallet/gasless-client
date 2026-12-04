import i18n from '@/shared/lib/i18n'

/**
 * Shown when the app was opened from Telegram but the Telegram SDK failed to
 * start (spec 004). Plain markup: providers and stores are not loaded.
 */
export function TelegramInitFailed() {
  const ru = /^(?:ru|uk)/.test(i18n.language || navigator.language)
  return (
    <div style={{ padding: 24, fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, Roboto, "Helvetica Neue", sans-serif', textAlign: 'center', marginTop: '30vh' }}>
      <h2 style={{ fontSize: 20, fontWeight: 600 }}>
        {ru ? 'Не удалось запустить приложение' : 'The app could not start'}
      </h2>
      <p style={{ marginTop: 12, opacity: 0.7 }}>
        {ru
          ? 'Обновите Telegram и откройте кошелёк снова. Ваши средства в безопасности.'
          : 'Update Telegram and open the wallet again. Your funds are safe.'}
      </p>
    </div>
  )
}
