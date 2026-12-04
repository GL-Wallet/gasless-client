import { useAppSettingsStore } from '@/entities/app-settings'
import { useAuth } from '@/kernel/auth'
import { PASSCODE_LENGTH } from '@/kernel/auth/constants'
import { useBiometry } from '@/shared/hooks/useBiometry'
import { DURATION, EASE_IOS } from '@/shared/lib/motion'
import { hapticNotify, useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { StepHero } from '@/shared/ui/illustration'
import { Keypad, PinDots } from '@/shared/ui/keypad'
import { InlineStatus } from '@/shared/ui/status'
import { Button } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Step = 'intro' | 'create' | 'confirm' | 'biometry'

/** The last dot stays on screen this long before the step changes (it was typed). */
const ADVANCE_DELAY_MS = 160
/** Red dots shake, then clear (PinDots shake is 420 ms). */
const MISMATCH_CLEAR_MS = 480

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.fast, ease: EASE_IOS } },
  exit: { opacity: 0, transition: { duration: DURATION.exit, ease: EASE_IOS } },
}

/**
 * Passcode setup (spec 012), reached through `authenticate({ actionType: 'setup' })`.
 * Job: "make sure only I can open this wallet and move its money".
 *
 * intro → create → confirm → biometry (only when the device has it) → the
 * kernel's `_onPasscodeSuccess`, unchanged: it saves the hash, resolves
 * `authenticate()` and navigates on. The passcode length and what is stored
 * come from kernel/auth as before. Replaces the kernel `PasscodeSetup` view on
 * this route only (unlock and update screens still use the kernel views).
 */
export function PasscodeSetupPage() {
  const { t } = useTranslation()
  const { _onPasscodeSuccess } = useAuth()
  const biometry = useBiometry()
  const { isBiometryEnabled, updateSettings } = useAppSettingsStore(s => ({
    isBiometryEnabled: s.isBiometryEnabled,
    updateSettings: s.updateSettings,
  }))

  const [step, setStep] = useState<Step>('intro')
  const [digits, setDigits] = useState('')
  const [first, setFirst] = useState<string | null>(null)
  const [mismatch, setMismatch] = useState(false)
  const [mismatchCount, setMismatchCount] = useState(0)
  const [bioBusy, setBioBusy] = useState(false)
  const [bioDenied, setBioDenied] = useState(false)
  // The confirmed passcode while the biometry step is open; never rendered.
  const chosen = useRef<string | null>(null)
  const finished = useRef(false)
  // Digits typed while a full row waits to move on (fast typists): they start the next row.
  const overflow = useRef('')
  // Set once the second entry matched: the keypad is done, whatever comes next.
  const confirming = useRef(false)
  // Matched before useBiometry finished mounting: decide once it knows.
  const [bioPending, setBioPending] = useState(false)

  const finish = (passcode: string) => {
    if (finished.current)
      return
    finished.current = true
    chosen.current = null
    _onPasscodeSuccess(passcode)
  }

  const afterConfirm = async (passcode: string) => {
    confirming.current = true
    // Biometry already on (a passcode set again): keep its stored token in step
    // with the new passcode, or it would unlock with the old one. If that fails,
    // turn biometry off rather than keep a token for the old passcode.
    if (isBiometryEnabled) {
      const saved = await biometry.updateToken(passcode)
      if (!saved) {
        updateSettings({ isBiometryEnabled: false })
        void biometry.updateToken(null)
      }
      finish(passcode)
      return
    }
    if (biometry.isAvailable === undefined) {
      chosen.current = passcode
      setBioPending(true)
      return
    }
    if (biometry.isAvailable) {
      chosen.current = passcode
      setStep('biometry')
      return
    }
    finish(passcode)
  }

  useEffect(() => {
    if (!bioPending || biometry.isAvailable === undefined)
      return
    setBioPending(false)
    if (biometry.isAvailable)
      setStep('biometry')
    else if (chosen.current)
      finish(chosen.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bioPending, biometry.isAvailable])

  // A full row of dots moves the flow on.
  useEffect(() => {
    if (digits.length !== PASSCODE_LENGTH || mismatch)
      return
    const timer = setTimeout(() => {
      if (step === 'create') {
        setFirst(digits)
        setDigits(overflow.current.slice(0, PASSCODE_LENGTH))
        overflow.current = ''
        setStep('confirm')
      }
      else if (step === 'confirm') {
        if (digits === first) {
          void afterConfirm(digits)
        }
        else {
          hapticNotify('error')
          setMismatch(true)
          setMismatchCount(n => n + 1)
        }
      }
    }, ADVANCE_DELAY_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits, step, first, mismatch])

  // After a mismatch: shake red, then start again from the first entry.
  useEffect(() => {
    if (!mismatch)
      return
    const timer = setTimeout(() => {
      setDigits('')
      setFirst(null)
      setStep('create')
      setMismatch(false)
    }, MISMATCH_CLEAR_MS)
    return () => clearTimeout(timer)
  }, [mismatch])

  const onDigit = (d: string) => {
    if (mismatch || finished.current || confirming.current)
      return
    if (digits.length >= PASSCODE_LENGTH) {
      if (step === 'create')
        overflow.current += d
      return
    }
    setDigits(prev => (prev.length < PASSCODE_LENGTH ? prev + d : prev))
  }
  const onBackspace = () => {
    if (mismatch || finished.current || confirming.current)
      return
    if (overflow.current) {
      overflow.current = overflow.current.slice(0, -1)
      return
    }
    setDigits(prev => prev.slice(0, -1))
  }

  const bioKind = biometry.type === 'face' ? 'face' : biometry.type === 'finger' ? 'finger' : 'other'
  const bioTitle = {
    face: t('onboarding.biometry.title.face', 'Turn on Face ID'),
    finger: t('onboarding.biometry.title.finger', 'Turn on fingerprint'),
    other: t('onboarding.biometry.title.other', 'Turn on biometrics'),
  }[bioKind]

  const turnOnBiometry = async () => {
    const passcode = chosen.current
    if (!passcode || bioBusy)
      return
    setBioBusy(true)
    setBioDenied(false)
    try {
      const granted = await biometry.requestAccess({ reason: t('onboarding.biometry.reason', 'Unlock your Gasless wallet') })
      const saved = granted ? await biometry.updateToken(passcode) : null
      if (!saved) {
        hapticNotify('warning')
        setBioDenied(true)
        return
      }
      updateSettings({ isBiometryEnabled: true })
      finish(passcode)
      hapticNotify('success')
    }
    finally {
      setBioBusy(false)
    }
  }

  const skipBiometry = () => {
    if (chosen.current && !bioBusy)
      finish(chosen.current)
  }

  const introLabel = t('onboarding.passcode.intro.button', 'Set passcode')
  const laterLabel = t('onboarding.biometry.later', 'Maybe later')
  const isNativeMain = useMainButton(
    step === 'intro'
      ? { text: introLabel, onClick: () => setStep('create') }
      : step === 'biometry'
        ? { text: bioTitle, onClick: () => void turnOnBiometry(), loading: bioBusy }
        : null,
  )
  const isNativeSecondary = useSecondaryButton(
    step === 'biometry' && isNativeMain
      ? { text: laterLabel, onClick: skipBiometry, enabled: !bioBusy, position: 'bottom' }
      : null,
  )

  const isPin = step === 'create' || step === 'confirm'
  const pinTitle = step === 'create'
    ? t('onboarding.passcode.create.title', 'Create a passcode')
    : t('onboarding.passcode.confirm.title', 'Repeat the passcode')
  const pinLead = mismatch || (step === 'create' && mismatchCount > 0)
    ? t('onboarding.passcode.mismatch', 'Passcodes didn’t match. Try again.')
    : step === 'create'
      ? t('onboarding.passcode.create.lead', { defaultValue: 'Enter {{count}} digits.', count: PASSCODE_LENGTH })
      : t('onboarding.passcode.confirm.lead', { defaultValue: 'Enter the same {{count}} digits again.', count: PASSCODE_LENGTH })
  const showsError = mismatch || (step === 'create' && mismatchCount > 0 && digits.length === 0)

  return (
    <div className="flex flex-1 flex-col">
      <AnimatePresence mode="wait" initial={false}>
        {step === 'intro' && (
          <m.div key="intro" {...fade} className="flex flex-1 flex-col text-center">
            <StepHero
              center
              art="passcode"
              title={t('onboarding.passcode.intro.title', 'Protect your wallet with a passcode')}
              lead={t('onboarding.passcode.intro.lead', 'You’ll enter it to open Gasless and to approve every transfer.')}
            />
            <p className="mx-auto max-w-[34ch] pb-3 pt-6 text-subhead text-ds-text-secondary">
              {t('onboarding.passcode.intro.hint', 'Forgot it? You can restore the wallet with its recovery phrase.')}
            </p>
            {!isNativeMain && (
              <Button mode="filled" size="l" stretched className="!flex-none" onClick={() => setStep('create')}>{introLabel}</Button>
            )}
          </m.div>
        )}

        {isPin && (
          <m.div key="pin" {...fade} className="flex flex-1 flex-col">
            <StepHero
              art="covers-eyes"
              playKey={mismatchCount}
              title={(
                <AnimatePresence mode="wait" initial={false}>
                  <m.span key={pinTitle} {...fade} className="block">{pinTitle}</m.span>
                </AnimatePresence>
              )}
              lead={(
                <p
                  role={showsError ? 'alert' : undefined}
                  aria-live="polite"
                  className={cn('m-0', showsError && 'text-ds-danger')}
                >
                  {pinLead}
                </p>
              )}
            />
            <div className="min-h-4 flex-1" />
            <PinDots
              className="self-center"
              length={PASSCODE_LENGTH}
              filled={digits.length}
              state={mismatch ? 'error' : 'idle'}
              errorKey={mismatchCount}
            />
            <div className="min-h-6 flex-[1.4]" />
            <Keypad
              className="pb-2"
              variant="pin"
              letters
              label={pinTitle}
              decimal={null}
              captureKeyboard
              onKey={k => (k === 'backspace' ? onBackspace() : k === 'decimal' ? false : onDigit(k))}
            />
          </m.div>
        )}

        {step === 'biometry' && (
          <m.div key="biometry" {...fade} className="flex flex-1 flex-col text-center">
            <div className="flex flex-1 flex-col items-center">
              <StepHero
                center
                art={bioKind === 'finger' ? 'biometry-finger' : 'biometry-face'}
                title={bioTitle}
                lead={t('onboarding.biometry.lead', 'Open the wallet and approve transfers without typing the passcode.')}
              />
              {bioDenied && (
                <InlineStatus tone="warning" className="mt-2 w-full text-left">
                  {t('onboarding.biometry.denied', 'Telegram couldn’t turn it on. Allow biometrics for Telegram in your phone’s settings, or continue with the passcode.')}
                </InlineStatus>
              )}
            </div>
            <div className="flex w-full flex-col gap-2 pt-6">
              {!isNativeMain && (
                <Button mode="filled" size="l" stretched className="!flex-none" loading={bioBusy} onClick={() => void turnOnBiometry()}>{bioTitle}</Button>
              )}
              {!isNativeSecondary && (
                <Button mode="plain" size="l" stretched className="!flex-none" disabled={bioBusy} onClick={skipBiometry}>{laterLabel}</Button>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
