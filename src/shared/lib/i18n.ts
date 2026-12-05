import i18n from 'i18next'
import Backend from 'i18next-http-backend'
import { initReactI18next } from 'react-i18next'
import { fetchTextWithTimeout } from './net/with-timeout'

/** A locale that does not load in time is skipped: screens fall back to their built-in English. */
const LOCALE_TIMEOUT_MS = 8_000

i18n
  .use(Backend)
  .use(initReactI18next)
  .init({
    lng: navigator.language,
    fallbackLng: 'en',
    debug: false,

    interpolation: {
      escapeValue: false,
    },

    backend: {
      // The default request has no timeout: a stalled locale fetch kept the app
      // suspended on a blank screen. A timeout is final (no retry loop).
      request: (_options: unknown, url: string, _payload: unknown, callback: (error: unknown, response?: { status: number, data: string }) => void) => {
        fetchTextWithTimeout(url, LOCALE_TIMEOUT_MS).then(
          response => callback(response.status >= 400 ? `HTTP ${response.status}` : null, response),
          (error: unknown) => callback(error),
        )
      },
    },
  })

// The document's language, kept in step with the UI. `<html lang="en">` is static in
// index.html, so a Ukrainian or Russian UI still announced itself as English and a screen
// reader pronounced Cyrillic with an English voice (WCAG 3.1.1). One writer, on boot and on
// every change.
function syncDocumentLanguage(language?: string) {
  if (language && typeof document !== 'undefined')
    document.documentElement.lang = language
}
syncDocumentLanguage(i18n.language)
i18n.on('languageChanged', syncDocumentLanguage)

export default i18n
