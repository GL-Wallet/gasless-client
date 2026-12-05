import type { ReactNode } from 'react'
import { Button } from '@telegram-apps/telegram-ui'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { SigningSheet } from '@/features/wallet-actions'
import {
  formatAmountInput,
  normalizeLinkAmount,
  useSendDraft,
  useSendTransfer,
  useTransferInFlight,
} from '@/features/wallet-actions/transfer'
import { ROUTES } from '@/shared/constants/routes'
import { navigateBack, navigateForward } from '@/shared/lib/motion'
import { hapticNotify, useMainButton } from '@/shared/lib/telegram'
import { KEYPAD_SCREEN_HEIGHT } from '@/shared/ui/keypad'
import { ResultHero } from '@/shared/ui/result-hero'
import { SendAmountScreen } from './SendAmountScreen'
import { SendConfirmSheet } from './SendConfirmSheet'
import { SendRecipientScreen } from './SendRecipientScreen'

/** How long the confirm button shows its spinner before the passcode screen takes over. */
const CONFIRM_PRESS_MS = 320

/** Paths that keep the draft when Send unmounts: its own steps, the passcode screen, the in-progress screen. */
function keepsDraft(path: string) {
  return path.startsWith(ROUTES.WALLET_TRANSFER)
    || path.startsWith('/passcode-')
    || path === ROUTES.TRANSACTION_IN_PROGRESS
    // A refused TRX send lands here straight from Send: keep the draft so
    // "Try again" comes back filled in (submitted/unknown reset it themselves).
    || path.startsWith(ROUTES.TRANSACTION_RESULT)
}

/**
 * Applies `?to=&label=&amount=` (Send hub chips, Home quick send and scan,
 * `sendPath()`) once, then strips them from the URL so Back never re-applies
 * them over what the user typed since.
 */
function usePrefill(tokenProp: 'USDT' | 'TRX' | undefined) {
  const params = new URLSearchParams(useSearch())
  const to = params.get('to')
  const label = params.get('label') ?? undefined
  const amount = normalizeLinkAmount(params.get('amount') ?? '') ?? ''
  const [applied] = useState(() => {
    const draft = useSendDraft.getState()
    if (to) {
      draft.reset({ token: tokenProp ?? draft.token, input: to.trim(), label: label?.slice(0, 64), amount })
      return true
    }
    if (tokenProp && tokenProp !== draft.token)
      draft.set({ token: tokenProp, isMax: false })
    return false
  })
  useEffect(() => {
    if (applied)
      navigate(window.location.pathname, { replace: true })
  }, [applied])
}

export interface SendFlowProps {
  token?: 'USDT' | 'TRX'
  /** Own-wallet slice: notice shown in the confirm sheet (e.g. "You will sign 2 transactions"). */
  signingNotice?: ReactNode
  externalSignatures?: number
}

/**
 * Send: amount (keypad) -> recipient -> confirm sheet -> passcode -> result.
 * Steps are `?step=to` on the same route, so the Telegram BackButton walks
 * back through them. The draft lives in a store (see send-draft.ts); this
 * component only maps state to screens and the native MainButton.
 */
export function SendFlow({ token, signingNotice, externalSignatures }: SendFlowProps) {
  const { t, i18n } = useTranslation()
  usePrefill(token)
  const s = useSendTransfer()
  const inFlight = useTransferInFlight()
  const step = new URLSearchParams(useSearch()).get('step') === 'to' ? 'to' : 'amount'
  const [confirmFor, setConfirmFor] = useState<'amount' | 'to'>()
  // The sheet belongs to the step it was opened on: Back closes it with the step.
  const confirmOpen = confirmFor === step

  // Leaving Send (Back to Home, a fix link) starts the next Send empty.
  // The check waits a tick: on unmount the router may not have committed the new path yet.
  useEffect(() => () => {
    queueMicrotask(() => {
      if (!keepsDraft(window.location.pathname))
        useSendDraft.getState().reset()
    })
  }, [])

  const goToRecipient = () => navigateForward(`${window.location.pathname}?step=to`)
  const openConfirm = () => {
    // Forensic #2: the review sheet opened while the iOS keyboard was still up and
    // its Confirm pill was clipped for the first frames. Drop the keyboard first.
    const active = document.activeElement
    if (active instanceof HTMLElement)
      active.blur()
    if (s.openConfirm())
      setConfirmFor(step)
    else
      hapticNotify('error')
  }
  // Confirm shows the press first (spinner inside the button, Walt ref-24),
  // then hands over to the passcode screen. Only the hand-over is delayed;
  // signing itself is unchanged and still guarded by s.sign.
  const [confirming, setConfirming] = useState(false)
  const confirmTimer = useRef<ReturnType<typeof setTimeout>>()
  const latestSend = useRef(s)
  latestSend.current = s
  const latestOpen = useRef(confirmOpen)
  latestOpen.current = confirmOpen
  useEffect(() => () => clearTimeout(confirmTimer.current), [])
  const closeConfirm = () => {
    // Closing during the press cancels the hand-over: nothing is signed.
    clearTimeout(confirmTimer.current)
    setConfirming(false)
    setConfirmFor(undefined)
    s.closeConfirm()
  }

  // A closed sheet never keeps a stale spinner.
  const pressing = confirming && confirmOpen
  const confirmAndSign = () => {
    if (pressing || !s.canSign)
      return
    // A connected wallet opens its own app: no press hand-over delay before it.
    if (s.external)
      return void s.sign()
    setConfirming(true)
    clearTimeout(confirmTimer.current)
    confirmTimer.current = setTimeout(() => {
      // Still on the review sheet (Back also closes it): only then sign.
      if (!latestOpen.current)
        return setConfirming(false)
      void latestSend.current.sign()
      setConfirming(false)
    }, CONFIRM_PRESS_MS)
  }

  const recipientReady = !s.recipientIssue
  const amountReady = !s.amountIssue
  const confirmText = s.confirmValues
    ? t('send.confirm.button', {
        defaultValue: 'Confirm and send {{amount}} {{token}}',
        amount: formatAmountInput(s.confirmValues.amountText, i18n.language),
        token: s.confirmValues.token,
      })
    : ''

  // Amount step: the CTA sits in the page right above the keypad (Walt ref-08)
  // and names the next step. The native MainButton takes over for the
  // recipient step and the review sheet.
  const amountCta = {
    text: recipientReady ? t('send.continue', 'Continue') : t('send.chooseRecipient', 'Choose recipient'),
    onClick: () => (recipientReady ? openConfirm() : goToRecipient()),
    enabled: amountReady && !(recipientReady && s.feeIssue),
  }
  // The review sheet carries its own CTA inside it (FloatingSheet actions; owner:
  // never the native button outside a floating sheet). A connected wallet signs
  // with the SigningSheet's own pills. The page pill is for the recipient step.
  const confirmAction = confirmOpen && s.confirmValues && !inFlight
    ? { label: confirmText, onClick: confirmAndSign, disabled: !s.canSign, loading: s.isSigning || pressing, haptic: 'medium' as const }
    : null
  const main = inFlight || confirmOpen || step === 'amount'
    ? null
    : { text: t('send.continue', 'Continue'), onClick: openConfirm, enabled: !s.blocker }
  const isNative = useMainButton(main)

  // In-app wallet: signing happens behind the passcode screen, so a remount
  // mid-send shows this. A connected wallet signs inside the SigningSheet on
  // this screen: keep the sheet (progress, Cancel) mounted instead.
  if (inFlight && !s.external) {
    // A TRX send broadcasts from here: the same "Sending…" hero as the result page.
    return (
      <div className="flex w-full flex-1 flex-col items-center pt-[84px]">
        <ResultHero
          live
          tone="pending"
          title={t('send.result.title.sending', 'Sending…')}
          amount={`${formatAmountInput(s.amountText, i18n.language)} ${s.token}`}
          detail={t('send.pending.description', 'Waiting for the TRON network. Don’t close the app.')}
        />
      </div>
    )
  }

  // The reason Continue is off, when no other line on screen says it.
  const quietReason = step === 'to'
    // An empty field needs no line: Paste and Scan in the field say it.
    ? s.recipientIssue === 'username'
      ? t('send.reason.username', 'Tap Use to send to this username')
      : !s.recipientIssue && s.feeIssue === 'loading'
          ? t('send.reason.fee', 'Loading the fee…')
          : undefined
    : undefined

  return (
    <div
      className="flex flex-1 flex-col"
      // The keypad screen is sized to the visible webview and never scrolls. The
      // recipient step grows naturally (forensic #1/#12: a fixed-height page pushed
      // its CTA below the fold, and it reappeared mid-content once the status line
      // landed) and pins the action to the bottom with `mt-auto` below.
      style={step === 'amount' ? { height: KEYPAD_SCREEN_HEIGHT, flex: 'none' } : undefined}
    >
      {step === 'amount'
        ? <SendAmountScreen s={s} onEditRecipient={goToRecipient} cta={confirmOpen ? undefined : amountCta} />
        : <SendRecipientScreen s={s} onEditAmount={() => navigateBack()} reason={quietReason} />}

      {!isNative && main && !confirmOpen && step !== 'amount' && (
        <div className="mt-auto pt-2">
          <Button mode="filled" size="l" stretched disabled={!main.enabled} onClick={main.onClick}>
            {main.text}
          </Button>
        </div>
      )}

      {s.external && (
        <SigningSheet
          open={confirmOpen && !!s.confirmValues}
          onOpenChange={(open) => {
            if (!open)
              closeConfirm()
          }}
          steps={s.confirmValues
            ? s.confirmValues.token === 'USDT' && s.transferInfo?.optimization !== false && !!s.transferInfo?.fee && s.transferInfo.address
              ? [
                  { purpose: 'payment', amount: s.confirmValues.amount, token: 'USDT', to: s.confirmValues.address },
                  { purpose: 'fee', amount: s.transferInfo.fee, token: 'TRX', to: s.transferInfo.address },
                ]
              : [{ purpose: s.confirmValues.token === 'USDT' ? 'payment' : 'trx', amount: s.confirmValues.amount, token: s.confirmValues.token, to: s.confirmValues.address }]
            : []}
          onSign={() => void s.sign()}
          signing={s.isSigning}
          error={s.signError}
          onDismissError={s.dismissSignError}
          nativeButton={false}
        />
      )}
      <SendConfirmSheet
        open={!s.external && confirmOpen && !!s.confirmValues}
        onClose={closeConfirm}
        values={s.confirmValues}
        fee={s.fee}
        usdPrice={s.usdPrice}
        usdPerTrx={s.usdPerTrx}
        signingNotice={signingNotice}
        externalSignatures={externalSignatures}
        action={confirmAction}
      />
    </div>
  )
}
