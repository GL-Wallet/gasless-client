import { useTranslation } from 'react-i18next'

/** Money and date formatting in the UI language (Intl), for social screens. */
export function useNumberFormat() {
  const { i18n } = useTranslation()
  return {
    num: (n: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(n),
    usdt: (n: number) => `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(n)} USDT`,
    trx: (n: number) => `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(n)} TRX`,
  }
}
