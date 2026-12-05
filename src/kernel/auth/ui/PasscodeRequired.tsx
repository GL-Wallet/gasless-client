import type { BiometryOutcome } from '../model/biometryUnlock'
import type { Passcode } from '../model/types'
import { Button, Placeholder, Tappable, Text } from '@telegram-apps/telegram-ui'

import { Fingerprint, ScanFace } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useTranslation } from 'react-i18next'
import { authenticateBiometry } from '@/shared/hooks/useBiometry'
import { getTguiPlatform, hapticNotify } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { PASSCODE_LENGTH } from '../constants'
import { biometryOutcome, waitForPasscodeRead } from '../model/biometryUnlock'
import { useAuthStore } from '../model/store'
import { useAuth } from '../model/useAuth'
import { getHashedPasscode } from '../utils/getHashedPasscode'
import { PinPad } from './PinPad'

interface Props {
  /** Replaces "Enter passcode" (e.g. "Confirm sign out"). */
  title?: string
  /** Optional line under the title, e.g. what this passcode confirms. */
  subtitle?: string
  /** The subtitle in the destructive colour (an action that removes something). */
  subtitleDestructive?: boolean
  isBiometryEnabled: boolean
  passcodeHash: Passcode
  onPasscodeSuccess: (newPasscode: string) => void
  /**
   * Unlock screen only: "Sign out and restore with recovery phrase" in the
   * Forgot passcode sheet (with its own confirm). Never on the screen itself.
   */
  onSignOut?: () => void
  /**
   * After a correct passcode entry that followed a stale or missing biometric
   * token: saves the token again (`stale` is what the device held, if anything;
   * it may be an older passcode). Never logs either value.
   */
  onBiometryHeal?: (stale: string | null, passcode: string) => void
}

type BiometryNote = Exclude<BiometryOutcome, 'unlock' | 'unverifiable'>

export function PasscodeRequired({
  title: titleOverride,
  subtitle,
  subtitleDestructive,
  isBiometryEnabled,
  passcodeHash,
  onPasscodeSuccess,
  onSignOut,
  onBiometryHeal,
}: Props) {
  const [enteredPasscode, setEnteredPasscode] = useState<Passcode>(null)

  const { t } = useTranslation()

  // Checked once per completed code: the callbacks are read from a ref, so a
  // re-render (new onPasscodeSuccess identity) never checks or succeeds twice.
  const latest = useRef({ passcodeHash, onPasscodeSuccess, isBiometryEnabled, onBiometryHeal })
  latest.current = { passcodeHash, onPasscodeSuccess, isBiometryEnabled, onBiometryHeal }

  // Wrong code: the dots shake while still full, then clear (input blocked meanwhile).
  const [errorTick, setErrorTick] = useState(0)
  const [checking, setChecking] = useState(false)
  // A biometric outcome that did not unlock: shown above the keypad.
  const [bioNote, setBioNote] = useState<BiometryNote | null>(null)
  // Recognised, but the token is missing or not the app passcode: what the
  // device held (in memory only), so the next correct entry can save it again.
  const stale = useRef<{ token: string | null } | null>(null)
  // Unlocked (keypad or biometry): later biometric results are ignored.
  const settled = useRef(false)
  const mounted = useRef(false)
  // Only the newest request's result counts (prompts are shared app-wide).
  const requestSeq = useRef(0)

  // Set when a result came before the hash could be checked (unreadable):
  // once a Retry reads it, Face ID is asked again.
  const [awaitingHash, setAwaitingHash] = useState(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      // The token held in memory goes with the screen.
      stale.current = null
    }
  }, [])

  const requestBiometry = useCallback(async () => {
    if (!latest.current.isBiometryEnabled || settled.current)
      return
    const id = ++requestSeq.current
    const current = () => id === requestSeq.current && mounted.current && !settled.current
    setBioNote(null)
    const result = await authenticateBiometry()
    if (!current())
      return
    // Face ID can answer before the stored hash is read: wait for the read.
    const { read, hash } = await waitForPasscodeRead()
    if (!current())
      return
    const outcome = biometryOutcome(result, read, hash)
    if (outcome === 'unlock' && result.kind === 'token') {
      settled.current = true
      ++requestSeq.current
      stale.current = null
      setChecking(true)
      latest.current.onPasscodeSuccess(result.token)
      // Normally the screen is gone by now; never leave the pad locked if it is not.
      setTimeout(() => {
        if (!mounted.current)
          return
        settled.current = false
        setChecking(false)
      }, 1500)
      return
    }
    if (outcome === 'reenroll')
      stale.current = { token: result.kind === 'token' ? result.token : null }
    // Unverifiable: the Retry screen (or setup) is what shows; asked again once read.
    if (outcome === 'unverifiable') {
      setAwaitingHash(true)
    }
    else {
      hapticNotify(outcome === 'unavailable' ? 'warning' : 'error')
      setBioNote(outcome as BiometryNote)
    }
  }, [])

  const readState = useAuthStore(s => s.passcodeRead)
  useEffect(() => {
    if (awaitingHash && readState === 'found') {
      setAwaitingHash(false)
      void requestBiometry()
    }
  }, [awaitingHash, readState, requestBiometry])

  // The prompt opens on its own once per screen (a double mount shares it).
  useEffect(() => {
    void requestBiometry()
  }, [requestBiometry])

  const [forgotOpen, setForgotOpen] = useState(false)
  // The sheet's second step: confirm signing out (it removes the wallet from this device).
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [wrong, setWrong] = useState(false)

  useEffect(() => {
    if (!enteredPasscode || enteredPasscode.length !== PASSCODE_LENGTH)
      return

    if (getHashedPasscode(enteredPasscode) === latest.current.passcodeHash) {
      // All dots stay filled while the next screen takes over.
      settled.current = true
      // A Face ID answer still on its way is ignored from now on.
      ++requestSeq.current
      setChecking(true)
      // The biometric token was stale or missing: save it again with the
      // passcode that was just verified, so Face ID works next time.
      if (stale.current && latest.current.isBiometryEnabled) {
        const was = stale.current.token
        stale.current = null
        latest.current.onBiometryHeal?.(was, enteredPasscode)
      }
      latest.current.onPasscodeSuccess(enteredPasscode)
      // Normally the screen is gone by now; never leave the pad locked if it is not.
      const timer = setTimeout(() => {
        settled.current = false
        setChecking(false)
      }, 1500)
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

  const title = useMemo(() => titleOverride || t('auth.required.title'), [t, titleOverride])
  const method = getTguiPlatform() === 'ios' ? t('auth.biometry.faceId', 'Face ID') : t('auth.biometry.fingerprint', 'Fingerprint')
  const bioText = bioNote && {
    reenroll: onBiometryHeal
      ? t('auth.biometry.reenroll', '{{method}} needs to be set up again: enter your passcode once', { method })
      // Renewed only on the app unlock screen (not while another action waits).
      : t('auth.biometry.reenrollLater', '{{method}} needs to be set up again. Enter your passcode; it’s renewed the next time you unlock the app.', { method }),
    failed: t('auth.biometry.failed', '{{method}} didn’t work. Enter your passcode.', { method }),
    unavailable: t('auth.biometry.unavailable', '{{method}} isn’t available right now. Enter your passcode.', { method }),
  }[bioNote]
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
        subtitle={bioText || subtitle}
        subtitleError={!bioText && subtitleDestructive}
        length={PASSCODE_LENGTH}
        value={enteredPasscode ?? ''}
        errorTick={errorTick}
        error={wrong ? t('auth.required.wrong', 'Wrong passcode. Try again.') : undefined}
        disabled={checking || passcodeRead === 'pending'}
        backspaceLabel={t('send.delete', 'Delete')}
        onDigit={(digit) => {
          setWrong(false)
          // The re-enroll line stays until the passcode is in; the others go.
          setBioNote(note => (note === 'reenroll' ? note : null))
          setEnteredPasscode(prev => ((prev ?? '').length < PASSCODE_LENGTH ? (prev ?? '') + digit : prev))
        }}
        onBackspace={() => setEnteredPasscode(prev => (prev && prev.length > 1 ? prev.slice(0, -1) : null))}
        extraKey={isBiometryEnabled
          ? {
              label: getTguiPlatform() === 'ios' ? t('auth.required.useFaceId', 'Use Face ID') : t('auth.required.useBiometry', 'Use fingerprint'),
              icon: getTguiPlatform() === 'ios' ? <ScanFace strokeWidth={1.6} /> : <Fingerprint strokeWidth={1.6} />,
              onPress: () => void requestBiometry(),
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
