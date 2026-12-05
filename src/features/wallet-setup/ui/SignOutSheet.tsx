import type { Wallet } from '@/entities/wallet'
import { Button, Cell, Checkbox, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useAppSettingsStore } from '@/entities/app-settings'
import { isExternalWallet, isMnemonicWallet, lockedWalletAddresses, readStoredOnlyWallets, useWalletStore } from '@/entities/wallet'
import { getPasscode, useAuth, useAuthStore } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward, withPageTransition } from '@/shared/lib/motion'
import { setPasscodeReason } from '@/shared/lib/passcode-reason'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InsetSection } from '@/shared/ui/walt'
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
 * Sign out of all wallets (More). The sheet lists every wallet with its backup
 * status. Not all backed up: "Back up first" (primary) or "Sign out anyway",
 * which needs "I saved my recovery phrases" ticked here first. Then the sheet
 * closes and the app's full-page passcode screen confirms ("Confirm sign out",
 * Face ID if on). Back there cancels: nothing changes. Sign-out copies every
 * encrypted phrase to its archive first and stops if that fails (useSignOut).
 */
export function SignOutSheet({ open, onOpenChange }: Props) {
  const { t } = useTranslation()
  const addresses = useWalletStore(s => s.addresses)
  const entries = useWalletSetupStatus(s => s.entries)
  const loadStatus = useWalletSetupStatus(s => s.load)
  const hash = useAuthStore(s => s.hashedPasscode)
  const { authenticate } = useAuth()
  const { signOut } = useSignOut()

  const [saved, setSaved] = useState(false)
  // One confirmation at a time (a double tap must not ask twice).
  const running = useRef(false)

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

  // Each opening starts unticked.
  useEffect(() => {
    if (!open)
      setSaved(false)
  }, [open])

  const locked = useMemo(() => new Set(lockedWalletAddresses(addresses, getPasscode())), [addresses])
  const rows = useMemo(() => [...addresses, ...(storedOnly ?? [])].map(w => ({ wallet: w, state: backupState(w, entries[w.address]) })), [addresses, storedOnly, entries])
  const notBackedUp = rows.filter(r => r.state === 'not-backed-up')
  // "Back up first" opens a wallet this session can decrypt (not one locked
  // with an old passcode, nor one only another device holds).
  const backupTarget = notBackedUp.find(r => addresses.includes(r.wallet) && !locked.has(r.wallet.address))?.wallet
  // Any in-app wallet: the passcode is required. No hash then: blocked (fail closed).
  const hasInApp = rows.some(r => isMnemonicWallet(r.wallet))
  const blocked = storedOnly === null || (hasInApp && !hash)
  const reading = storedOnly === undefined
  const risky = notBackedUp.length > 0
  const canStart = !blocked && !reading && (!risky || saved)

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

  const finish = async () => {
    const pending = toast.loading(t('more.signOut.signingOut', 'Signing out…'))
    try {
      await signOut()
    }
    catch {
      // Nothing was deleted (the phrases could not be archived first).
      toast.error(t('auth.signOutFailed2', 'Couldn’t finish signing out. Your recovery phrases are kept. Try again.'), { id: pending })
      return
    }
    toast.dismiss(pending)
    // The welcome screen.
    withPageTransition(() => {
      useAppSettingsStore.getState().updateSettings({ isNewest: true })
      navigate(ROUTES.HOME, { replace: true })
    })
  }

  const start = async () => {
    if (!canStart || running.current)
      return
    running.current = true
    onOpenChange(false)
    try {
      if (hasInApp) {
        // The app's own passcode screen, full page (Face ID too when on).
        setPasscodeReason(t('more.signOut.passcodeLine', 'This removes all wallets from this device'), {
          title: t('more.signOut.passcodeTitle', 'Confirm sign out'),
          destructive: true,
        })
        // The transition may run its callback later: the promise settles only
        // from authenticate() itself (never resolved by an unrun callback).
        let settled = false
        let left = false
        const asked = new Promise<string>((resolve, reject) => {
          withPageTransition(() => {
            authenticate({ actionType: 'request' }).then(resolve, reject)
          })
        })
        // Leaving the passcode page without a result (Back) ends this request:
        // a passcode entered there later (history forward, another flow) never
        // signs out. Checked after the event, so the success navigation that
        // comes right before the result does not count.
        const events = ['popstate', 'pushState', 'replaceState'] as const
        const onNavigate = () => setTimeout(() => {
          if (settled || left || window.location.pathname === ROUTES.PASSCODE_REQUEST)
            return
          left = true
          // Its title must not show on another flow's passcode screen.
          setPasscodeReason(undefined)
          events.forEach(e => window.removeEventListener(e, onNavigate))
        }, 0)
        events.forEach(e => window.addEventListener(e, onNavigate))
        try {
          await asked
          settled = true
        }
        catch {
          // Back / cancel on the passcode screen: nothing changed.
          return
        }
        finally {
          settled = true
          events.forEach(e => window.removeEventListener(e, onNavigate))
          setPasscodeReason(undefined)
        }
        if (left)
          return
      }
      await finish()
    }
    finally {
      running.current = false
    }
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
        <div className="flex flex-col items-center gap-2 pt-2 text-center">
          <Sticker name={STICKER_FOR.signOut} size={96} />
          <Title level="2" weight="1" Component="h2">{t('more.signOut.title', 'Sign out of all wallets?')}</Title>
          <Text className="text-ds-text-secondary">
            {risky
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
        {risky && !blocked && !reading && (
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
        <div className="flex flex-col gap-2">
          {blocked && (
            <Text className="text-center text-ds-destructive" data-testid="sign-out-blocked">
              {t('more.signOut.blocked', 'Couldn’t read your wallets right now. Nothing was changed. Try again later.')}
            </Text>
          )}
          {blocked || reading
            ? null
            : risky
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
                      disabled={!saved}
                      onClick={() => void start()}
                      data-testid="sign-out-anyway"
                    >
                      {t('more.signOut.anyway', 'Sign out anyway')}
                    </Button>
                    {!saved && (
                      <Subheadline level="2" className="text-center text-ds-text-secondary">
                        {t('more.signOut.tickToContinue', 'Tick the box to confirm you saved your recovery phrases.')}
                      </Subheadline>
                    )}
                  </>
                )
              : (
                  <Button mode="filled" size="l" stretched className="gl-pill !bg-ds-destructive" onClick={() => void start()} data-testid="sign-out-continue">
                    {t('more.signOut.button', 'Sign out')}
                  </Button>
                )}
        </div>
      </div>
    </FloatingSheet>
  )
}
