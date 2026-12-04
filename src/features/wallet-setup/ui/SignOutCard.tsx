import { useWalletStore } from '@/entities/wallet'
import { hapticImpact } from '@/shared/lib/telegram'
import { InsetSection } from '@/shared/ui/walt'
import { ButtonCell } from '@telegram-apps/telegram-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SignOutSheet } from './SignOutSheet'

/** More: "Sign out" in its own card at the bottom, above the footer. */
export function SignOutCard() {
  const { t } = useTranslation()
  const hasWallets = useWalletStore(s => s.addresses.length > 0)
  const [open, setOpen] = useState(false)
  if (!hasWallets)
    return null
  return (
    <>
      <InsetSection footer={t('more.signOut.footer', 'Removes every wallet from this app. Restore them with their recovery phrases.')}>
        <ButtonCell
          mode="destructive"
          className="walt-row-44"
          onClick={() => {
            hapticImpact('light')
            setOpen(true)
          }}
          data-testid="more-sign-out"
        >
          {t('more.signOut.button', 'Sign out')}
        </ButtonCell>
      </InsetSection>
      <SignOutSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
