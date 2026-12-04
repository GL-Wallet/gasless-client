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

export default i18n
