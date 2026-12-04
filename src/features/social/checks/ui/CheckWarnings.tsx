import { ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function CheckWarnings() {
  const { t } = useTranslation()
  const items = [
    t('social.checks.warn1', 'The link IS the money. Anyone who opens it first can take the USDT. Send it only in a private chat to the right person.'),
    t('social.checks.warn2', 'Telegram stores chat messages on its servers. Do not post the link in groups or channels.'),
    t('social.checks.warn3', 'If nobody claims it, take it back any time in “Your checks”. Until then the person you sent it to can still claim it.'),
    t('social.checks.warn4', 'Gasless never asks you to open a check to “verify” a wallet. Links that do are scams.'),
  ]
  return (
    <div className="rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 space-y-2" data-testid="check-warnings">
      <div className="flex items-center gap-2 font-medium text-amber-600 dark:text-amber-400">
        <ShieldAlert className="size-5" />
        {t('social.checks.warnTitle', 'Read before you create a check')}
      </div>
      <ul className="list-disc pl-5 space-y-1 text-xs">
        {items.map(text => <li key={text}>{text}</li>)}
      </ul>
    </div>
  )
}
