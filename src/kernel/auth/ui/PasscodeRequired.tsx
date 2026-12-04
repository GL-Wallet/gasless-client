import type { Passcode } from '../model/types'
import { useBiometry } from '@/shared/hooks/useBiometry'

import { useEffectOnce } from '@/shared/hooks/useEffectOnce'
import { getTguiPlatform, hapticNotify } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'

import { Button, Placeholder, Tappable, Text } from '@telegram-apps/telegram-ui'
import { Fingerprint, ScanFace } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PASSCODE_LENGTH } from '../constants'
import { useAuthStore } from '../model/store'
import { useAuth } from '../model/useAuth'
import { getHashedPasscode } from '../utils/getHashedPasscode'
import { PinPad } from './PinPad'

interface Props {
  /** Optional line under the title, e.g. what this passcode confirms. */
  subtitle?: string
  isBiometryEnabled: boolean
  passcodeHash: Passcode
  onPasscodeSuccess: (newPasscode: string) => void
  /**
   * Unlock screen only: "Sign out and restore with recovery phrase" in the
   * Forgot passcode sheet (with its own confirm). Never on the screen itself.
   */
  onSignOut?: () => void
}

export function PasscodeRequired({
  subtitle,
  isBiometryEnabled,
  passcodeHash,
  onPasscodeSuccess,
  onSignOut,
}: Props) {
  const [enteredPasscode, setEnteredPasscode] = useState<Passcode>(null)

  const { authenticate } = useBiometry()

  const { t } = useTranslation()

  // Checked once per completed code: the callbacks are read from a ref, so a
  // re-render (new onPasscodeSuccess identity) never checks or succeeds twice.
  const latest = useRef({ passcodeHash, onPasscodeSuccess })
  latest.current = { passcodeHash, onPasscodeSuccess }

  const requestBiometry = useCallback(() => {
    if (!isBiometryEnabled)
      return

    authenticate().then((passcode) => {
      // The stored token must be the app passcode (an older build could save
      // a different one): a stale token never unlocks, the pad stays.
      if (passcode && getHashedPasscode(passcode) === latest.current.passcodeHash) {
        latest.current.onPasscodeSuccess(passcode)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffectOnce(requestBiometry)

  // Wrong code: the dots shake while still full, then clear (input blocked meanwhile).
  const [errorTick, setErrorTick] = useState(0)
  const [checking, setChecking] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  // The sheet's second step: confirm signing out (it removes the wallet from this device).
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [wrong, setWrong] = useState(false)

  useEffect(() => {
    if (!enteredPasscode || enteredPasscode.length !== PASSCODE_LENGTH)
      return

    if (getHashedPasscode(enteredPasscode) === latest.current.passcodeHash) {
      // All dots stay filled while the next screen takes over.
      setChecking(true)
      latest.current.onPasscodeSuccess(enteredPasscode)
      // Normally the screen is gone by now; never leave the pad locked if it is not.
      const timer = setTimeout(() => setChecking(false), 1500)
      return () => clearTimeout(timer)
    }
    else {
      hapticNotify('error')
      setChecking(true)
      setWrong(true)
      setErrorTick(n => n + 1)
      // Red dots shake, then clear after 600 ms; the message stays until the next digit.
      const timer = setTimeout(() => {
        setEnteredPasscode(null)
        setChecking(false)
      }, 600)
      return () => clearTimeout(timer)
    }
  }, [enteredPasscode])

  const title = useMemo(() => t('auth.required.title'), [t])
  // The stored hash is still being read, or could not be read (spec: a read
  // error must never look like "no passcode" nor reject every code).
  const passcodeRead = useAuthStore(s => s.passcodeRead)
  const { _retryPasscodeRead } = useAuth()
  const [retrying, setRetrying] = useState(false)

  if (passcodeRead === 'unreadable') {
    return (
      <Placeholder
        className="flex-1"
        header={t('auth.unreadable.title', 'Couldn’t read your passcode')}
        description={t('auth.unreadable.text', 'Telegram storage did not answer. Your wallet is safe; nothing was changed. Try again.')}
        action={(
          <Button
            mode="filled"
            size="l"
            stretched
            loading={retrying}
            onClick={() => {
              setRetrying(true)
              void _retryPasscodeRead().finally(() => setRetrying(false))
            }}
          >
            {t('auth.unreadable.retry', 'Try again')}
          </Button>
        )}
      />
    )
  }

  // Every platform: our iOS-lock-screen pad (TGUI PinInput showed no progress:
  // entered digits did not fill). Desktop types digits and Backspace on the
  // physical keyboard into the same pad (Keypad captureKeyboard).
  return (
    <>
      <PinPad
        title={title}
        subtitle={subtitle}
        length={PASSCODE_LENGTH}
        value={enteredPasscode ?? ''}
        errorTick={errorTick}
        error={wrong ? t('auth.required.wrong', 'Wrong passcode. Try again.') : undefined}
        disabled={checking || passcodeRead === 'pending'}
        backspaceLabel={t('send.delete', 'Delete')}
        onDigit={(digit) => {
          setWrong(false)
          setEnteredPasscode(prev => ((prev ?? '').length < PASSCODE_LENGTH ? (prev ?? '') + digit : prev))
        }}
        onBackspace={() => setEnteredPasscode(prev => (prev && prev.length > 1 ? prev.slice(0, -1) : null))}
        extraKey={isBiometryEnabled
          ? {
              label: getTguiPlatform() === 'ios' ? t('auth.required.useFaceId', 'Use Face ID') : t('auth.required.useBiometry', 'Use fingerprint'),
              icon: getTguiPlatform() === 'ios' ? <ScanFace strokeWidth={1.6} /> : <Fingerprint strokeWidth={1.6} />,
              onPress: requestBiometry,
            }
          : undefined}
        footer={(
          <Tappable Component="button" type="button" onClick={() => setForgotOpen(true)} className="min-h-11 rounded-full px-4 text-[15px] font-medium text-ds-link">
            {t('auth.required.forgot', 'Forgot passcode?')}
          </Tappable>
        )}
      />
      <FloatingSheet
        className="!bg-ds-bg"
        open={forgotOpen}
        onOpenChange={(open) => {
          setForgotOpen(open)
          if (!open)
            setConfirmSignOut(false)
        }}
        title={confirmSignOut ? t('setting.signOut.modal.title') : t('auth.required.forgotTitle', 'Forgot your passcode?')}
        closeLabel={t('send.close', 'Close')}
      >
        <div className="flex flex-col gap-5 px-6 pb-[calc(var(--ds-safe-bottom)+16px)] text-center">
          {confirmSignOut
            ? (
                <>
                  <Text className="text-ds-text-secondary">
                    {t('setting.signOut.modal.description')}
                  </Text>
                  <div className="flex flex-col gap-2">
                    <Button data-testid="unlock-sign-out-confirm" mode="filled" size="l" stretched className="!rounded-full !bg-ds-destructive" onClick={onSignOut}>
                      {t('setting.signOut.modal.button.signOut.initial')}
                    </Button>
                    <Button mode="plain" size="l" stretched className="!rounded-full" onClick={() => setConfirmSignOut(false)}>
                      {t('setting.signOut.modal.button.cancel')}
                    </Button>
                  </div>
                </>
              )
            : (
                <>
                  <Text className="text-ds-text-secondary">
                    {t('auth.required.forgotText', 'A passcode can’t be recovered: it never leaves this device. Sign out, then restore the wallet with its 12-word recovery phrase and choose a new passcode.')}
                  </Text>
                  <div className="flex flex-col gap-2">
                    <Button mode="filled" size="l" stretched className="!rounded-full" onClick={() => setForgotOpen(false)}>
                      {t('auth.required.forgotOk', 'Got it')}
                    </Button>
                    {onSignOut && (
                      <Button data-testid="unlock-sign-out" mode="plain" size="l" stretched className="!rounded-full [&_*]:!text-ds-destructive" onClick={() => setConfirmSignOut(true)}>
                        {t('auth.required.signOutRestore', 'Sign out and restore with recovery phrase')}
                      </Button>
                    )}
                  </div>
                </>
              )}
        </div>
      </FloatingSheet>
    </>
  )
}
