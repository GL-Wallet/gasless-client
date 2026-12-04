import type { Wallet } from '@/entities/wallet'
import { useAppSettingsStore } from '@/entities/app-settings'
import { isExternalWallet, isMnemonicWallet, lockedWalletAddresses, readStoredOnlyWallets, useWalletStore } from '@/entities/wallet'
import { getHashedPasscode, getPasscode, PinPad, useAuthStore } from '@/kernel/auth'
import { PASSCODE_LENGTH } from '@/kernel/auth/constants'
import { ROUTES } from '@/shared/constants/routes'
import { useBiometry } from '@/shared/hooks/useBiometry'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { getTguiPlatform, hapticNotify } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection } from '@/shared/ui/walt'
import { Button, Cell, Checkbox, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Fingerprint, ScanFace } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useWalletSetupStatus } from '../model/setupStatus'
import { useSignOut } from '../model/useSignOut'

type BackupState = 'backed-up' | 'not-backed-up' | 'connected'

/** Whether the user holds this wallet's phrase outside the app. Unknown counts as "not backed up". */
export function backupState(wallet: Wallet, entry: { origin?: string, backup?: string } | undefined): BackupState {
  if (isExternalWallet(wallet))
    return 'connected'
  if (entry?.backup === 'done' || entry?.origin === 'imported')
    return 'backed-up'
  return 'not-backed-up'
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Sign out of all wallets (More). Lists every wallet with its backup status.
 * Not all backed up: "Back up first" (primary) or "Sign out anyway", which needs
 * the passcode (or biometrics) AND "I saved my recovery phrases". All backed
 * up: the passcode, then Sign out. Sign-out copies every encrypted phrase to
 * its archive first and stops if that fails (useSignOut).
 */
export function SignOutSheet({ open, onOpenChange }: Props) {
  const { t } = useTranslation()
  const addresses = useWalletStore(s => s.addresses)
  const entries = useWalletSetupStatus(s => s.entries)
  const loadStatus = useWalletSetupStatus(s => s.load)
  const hash = useAuthStore(s => s.hashedPasscode)
  const isBiometryEnabled = useAppSettingsStore(s => s.isBiometryEnabled)
  const updateSettings = useAppSettingsStore(s => s.updateSettings)
  const biometry = useBiometry()
  const { signOut } = useSignOut()

  const [step, setStep] = useState<'review' | 'confirm'>('review')
  const [anyway, setAnyway] = useState(false)
  const [saved, setSaved] = useState(false)
  const [code, setCode] = useState('')
  const [verified, setVerified] = useState(false)
  const [errorTick, setErrorTick] = useState(0)
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  // Wallets another device stored that this session doesn't hold: listed (and
  // warned about) too. Couldn't read: sign-out is blocked (it would fail anyway).
  // undefined while reading, null when it could not be read.
  const [storedOnly, setStoredOnly] = useState<Wallet[] | null | undefined>(undefined)
  useEffect(() => {
    if (!open)
      return
    setStoredOnly(undefined)
    let cancelled = false
    readStoredOnlyWallets().then(
      list => !cancelled && setStoredOnly(list),
      () => !cancelled && setStoredOnly(null),
    )
    return () => {
      cancelled = true
    }
  }, [open])

  // Each opening starts at the review.
  useEffect(() => {
    if (open)
      return
    setStep('review')
    setAnyway(false)
    setSaved(false)
    setCode('')
    setVerified(false)
    setWrong(false)
  }, [open])

  const locked = useMemo(() => new Set(lockedWalletAddresses(addresses, getPasscode())), [addresses])
  const rows = useMemo(() => [...addresses, ...(storedOnly ?? [])].map(w => ({ wallet: w, state: backupState(w, entries[w.address]) })), [addresses, storedOnly, entries])
  const notBackedUp = rows.filter(r => r.state === 'not-backed-up')
  // "Back up first" opens a wallet this session can decrypt (not one locked
  // with an old passcode, nor one only another device holds).
  const backupTarget = notBackedUp.find(r => addresses.includes(r.wallet) && !locked.has(r.wallet.address))?.wallet
  // Any in-app wallet: the passcode is required. No hash then: blocked (fail closed).
  const hasInApp = rows.some(r => isMnemonicWallet(r.wallet))
  const needsPasscode = hasInApp
  const blocked = storedOnly === null || (hasInApp && !hash)
  const reading = storedOnly === undefined
  const canSignOut = !blocked && !reading && (verified || !needsPasscode) && (!anyway || saved) && !busy

  const backUpFirst = () => {
    const target = backupTarget
    if (!target)
      return
    const index = useWalletStore.getState().addresses.findIndex(w => w.address === target.address && w.kind === target.kind)
    if (index >= 0)
      useWalletStore.getState().setActiveWallet(index)
    onOpenChange(false)
    navigateForward(`${ROUTES.SEED_PHRASE}?from=home`)
  }

  const accept = (entered: string) => {
    if (hash && getHashedPasscode(entered) === hash) {
      setVerified(true)
      hapticNotify('success')
      return true
    }
    return false
  }

  const onDigit = (d: string) => {
    if (verified || code.length >= PASSCODE_LENGTH)
      return
    setWrong(false)
    const next = code + d
    setCode(next)
    if (next.length === PASSCODE_LENGTH && !accept(next)) {
      hapticNotify('error')
      setWrong(true)
      setErrorTick(n => n + 1)
      setTimeout(() => setCode(''), 600)
    }
  }

  const unlockWithBiometrics = async () => {
    const token = await biometry.authenticate({ reason: t('more.signOut.title', 'Sign out of all wallets?') })
    if (token)
      accept(token)
  }

  const doSignOut = async () => {
    if (!canSignOut)
      return
    setBusy(true)
    try {
      await signOut()
    }
    catch {
      // Nothing was deleted (the phrases could not be archived first).
      toast.error(t('auth.signOutFailed2', 'Couldn’t finish signing out. Your recovery phrases are kept. Try again.'))
      setBusy(false)
      return
    }
    onOpenChange(false)
    // The welcome screen.
    withPageTransition(() => {
      updateSettings({ isNewest: true })
      navigate(ROUTES.HOME, { replace: true })
    })
  }

  const statusLabel = (state: BackupState) => ({
    'backed-up': `✓ ${t('more.signOut.backedUp', 'Backed up')}`,
    'not-backed-up': `⚠ ${t('more.signOut.notBackedUp', 'Not backed up')}`,
    'connected': t('more.signOut.connected', 'Connected: keys stay in your wallet app'),
  }[state])

  return (
    <FloatingSheet
      className="!bg-ds-bg"
      open={open}
      onOpenChange={onOpenChange}
      titleHidden
      title={t('more.signOut.title', 'Sign out of all wallets?')}
      closeLabel={t('send.close', 'Close')}
    >
      <div className="flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)]" data-testid="sign-out-sheet">
        {step === 'review' && (
          <>
            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              <Sticker name={STICKER_FOR.signOut} size={96} />
              <Title level="2" weight="1" Component="h2">{t('more.signOut.title', 'Sign out of all wallets?')}</Title>
              <Text className="text-ds-text-secondary">
                {notBackedUp.length
                  ? t('more.signOut.leadRisk', 'Wallets you haven’t backed up can’t be restored without their recovery phrase. Back them up first.')
                  : t('more.signOut.lead2', 'You can restore every wallet later with its recovery phrase. An encrypted copy also stays in your Telegram storage, opened only with its passcode.')}
              </Text>
            </div>
            <InsetSection>
              {rows.map(({ wallet, state }) => (
                <Cell
                  key={`${wallet.kind}:${wallet.address}`}
                  subtitle={(
                    <span className={state === 'not-backed-up' ? 'text-ds-destructive' : undefined} data-testid={`sign-out-status-${state}`}>
                      {statusLabel(state)}
                    </span>
                  )}
                >
                  {wallet.name}
                </Cell>
              ))}
            </InsetSection>
            <div className="flex flex-col gap-2">
              {blocked && (
                <Text className="text-center text-ds-destructive" data-testid="sign-out-blocked">
                  {t('more.signOut.blocked', 'Couldn’t read your wallets right now. Nothing was changed. Try again later.')}
                </Text>
              )}
              {blocked || reading
                ? null
                : notBackedUp.length > 0
                  ? (
                      <>
                        {backupTarget && (
                          <Button mode="filled" size="l" stretched className="gl-pill" onClick={backUpFirst} data-testid="sign-out-backup-first">
                            {t('more.signOut.backUpFirst', 'Back up first')}
                          </Button>
                        )}
                        <Button
                          mode="plain"
                          size="l"
                          stretched
                          className="!rounded-full [&_*]:!text-ds-destructive"
                          onClick={() => {
                            setAnyway(true)
                            setStep('confirm')
                          }}
                          data-testid="sign-out-anyway"
                        >
                          {t('more.signOut.anyway', 'Sign out anyway')}
                        </Button>
                      </>
                    )
                  : (
                      <Button mode="filled" size="l" stretched className="gl-pill !bg-ds-destructive" onClick={() => setStep('confirm')} data-testid="sign-out-continue">
                        {t('more.signOut.button', 'Sign out')}
                      </Button>
                    )}
            </div>
          </>
        )}

        {step === 'confirm' && needsPasscode && !verified && (
          <PinPad
            sticker="passcode"
            title={t('more.signOut.enterPasscode', 'Enter your passcode to sign out')}
            error={wrong ? t('auth.required.wrong', 'Wrong passcode. Try again.') : undefined}
            length={PASSCODE_LENGTH}
            value={code}
            errorTick={errorTick}
            backspaceLabel={t('send.delete', 'Delete')}
            onDigit={onDigit}
            onBackspace={() => setCode(c => c.slice(0, -1))}
            extraKey={isBiometryEnabled
              ? {
                  label: getTguiPlatform() === 'ios' ? t('auth.required.useFaceId', 'Use Face ID') : t('auth.required.useBiometry', 'Use fingerprint'),
                  icon: getTguiPlatform() === 'ios' ? <ScanFace strokeWidth={1.6} /> : <Fingerprint strokeWidth={1.6} />,
                  onPress: () => void unlockWithBiometrics(),
                }
              : undefined}
          />
        )}

        {step === 'confirm' && (verified || !needsPasscode) && (
          <>
            <div className="flex flex-col items-center gap-2 pt-2 text-center">
              <Sticker name={STICKER_FOR.signOut} size={96} />
              <Title level="2" weight="1" Component="h2">
                {needsPasscode ? t('more.signOut.confirmed', 'Passcode confirmed') : t('more.signOut.title', 'Sign out of all wallets?')}
              </Title>
            </div>
            {anyway && (
              <InsetSection>
                <Cell
                  Component="label"
                  before={<Checkbox checked={saved} onChange={e => setSaved(e.target.checked)} data-testid="sign-out-saved" />}
                  multiline
                >
                  {t('more.signOut.saved', 'I saved my recovery phrases')}
                </Cell>
              </InsetSection>
            )}
            <Button
              mode="filled"
              size="l"
              stretched
              className="gl-pill !bg-ds-destructive"
              disabled={!canSignOut}
              loading={busy}
              onClick={() => void doSignOut()}
              data-testid="sign-out-confirm"
            >
              {t('more.signOut.button', 'Sign out')}
            </Button>
            {anyway && !saved && (
              <Subheadline level="2" className="text-center text-ds-text-secondary">
                {t('more.signOut.tickToContinue', 'Tick the box to confirm you saved your recovery phrases.')}
              </Subheadline>
            )}
          </>
        )}
      </div>
    </FloatingSheet>
  )
}
