import { useAppSettingsStore } from '@/entities/app-settings'
import { useSignOut } from '@/features/wallet-setup'
import { PasscodeRequired, useAuth, useAuthStore } from '@/kernel/auth'

import { ROUTES } from '@/shared/constants/routes'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Button, Subheadline } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

export function PasscodeStartupPage() {
  const isBiometryEnabled = useAppSettingsStore(
    store => store.isBiometryEnabled,
  )
  const { _passcodeHash, _onPasscodeSuccess } = useAuth()
  // Storage unreadable: Retry only. Sign out would wipe a wallet that is fine.
  const unreadable = useAuthStore(store => store.passcodeRead === 'unreadable')

  const { t } = useTranslation()

  const { signOut } = useSignOut()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleReset = () => {
    // temporary
    // await api.unsubscribeAll();

    signOut()
    navigate(ROUTES.WALLET_SETUP)
  }

  const handleSuccess = (passcode: string) => {
    _onPasscodeSuccess(passcode)
  }

  return (
    <div className="relative flex-1 flex flex-col justify-between items-center space-y-8">
      <PasscodeRequired
        isBiometryEnabled={isBiometryEnabled}
        passcodeHash={_passcodeHash}
        onPasscodeSuccess={handleSuccess}
      />

      {!unreadable && (
        <>
          <Button mode="plain" size="l" stretched onClick={() => setConfirmOpen(true)}>
            {t('setting.signOut.button.signOut')}
          </Button>
          <FloatingSheet className="!bg-ds-bg" open={confirmOpen} onOpenChange={setConfirmOpen} title={t('setting.signOut.modal.title')}>
            <div className="flex flex-col gap-5 px-4 pb-4">
              <Drawer.Description asChild>
                <Subheadline level="1" Component="p" className="text-center text-ds-text-secondary">
                  {t('setting.signOut.modal.description')}
                </Subheadline>
              </Drawer.Description>
              <div className="flex flex-col gap-2">
                <Button mode="filled" size="l" stretched className="!bg-ds-danger-solid" onClick={() => handleReset()}>
                  {t('setting.signOut.modal.button.signOut.initial')}
                </Button>
                <Button mode="bezeled" size="l" stretched onClick={() => setConfirmOpen(false)}>
                  {t('setting.signOut.modal.button.cancel')}
                </Button>
              </div>
            </div>
          </FloatingSheet>
        </>
      )}
    </div>
  )
}
