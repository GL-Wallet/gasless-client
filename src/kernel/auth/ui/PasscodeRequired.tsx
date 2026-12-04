import type { Passcode } from '../model/types'
import { useBiometry } from '@/shared/hooks/useBiometry'

import { useEffectOnce } from '@/shared/hooks/useEffectOnce'
import { getTguiPlatform, hapticNotify } from '@/shared/lib/telegram'
import { SheetHeader, SheetOverlay } from '@/shared/ui/sheet'

import { Button, Modal, Placeholder, Text } from '@telegram-apps/telegram-ui'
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
}

export function PasscodeRequired({
  subtitle,
  isBiometryEnabled,
  passcodeHash,
  onPasscodeSuccess,
}: Props) {
  const [enteredPasscode, setEnteredPasscode] = useState<Passcode>(null)

  const { authenticate } = useBiometry()

  const { t } = useTranslation()

  const requestBiometry = useCallback(() => {
    if (!isBiometryEnabled)
      return

    authenticate().then((passcode) => {
      if (passcode) {
        onPasscodeSuccess(passcode)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffectOnce(requestBiometry)

  // Wrong code: the dots shake while still full, then clear (input blocked meanwhile).
  const [errorTick, setErrorTick] = useState(0)
  const [checking, setChecking] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [wrong, setWrong] = useState(false)

  // Checked once per completed code: the callbacks are read from a ref, so a
  // re-render (new onPasscodeSuccess identity) never checks or succeeds twice.
  const latest = useRef({ passcodeHash, onPasscodeSuccess })
  latest.current = { passcodeHash, onPasscodeSuccess }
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
        footer={isBiometryEnabled
          ? (
              <Button mode="plain" size="m" onClick={requestBiometry}>
                {getTguiPlatform() === 'ios' ? t('auth.required.useFaceId', 'Use Face ID') : t('auth.required.useBiometry', 'Use fingerprint')}
              </Button>
            )
          : (
              <Button mode="plain" size="m" onClick={() => setForgotOpen(true)}>
                {t('auth.required.forgot', 'Forgot passcode?')}
              </Button>
            )}
      />
      <Modal
        className="!bg-ds-bg"
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        overlayComponent={<SheetOverlay />}
        header={<SheetHeader title={t('auth.required.forgotTitle', 'Forgot your passcode?')} closeLabel={t('send.close', 'Close')} />}
      >
        <div className="flex flex-col gap-5 px-6 pb-[calc(var(--ds-safe-bottom)+16px)] text-center">
          <Text className="text-ds-text-secondary">
            {t('auth.required.forgotText', 'A passcode can’t be recovered: it never leaves this device. Sign out, then restore the wallet with its 12-word recovery phrase and choose a new passcode.')}
          </Text>
          <Button mode="filled" size="l" stretched className="!rounded-full" onClick={() => setForgotOpen(false)}>
            {t('auth.required.forgotOk', 'Got it')}
          </Button>
        </div>
      </Modal>
    </>
  )
}
