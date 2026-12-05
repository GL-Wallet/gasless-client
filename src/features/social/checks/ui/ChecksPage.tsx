import type { CheckChainState } from '../model/chain'
import type { ChecksNotice } from '../model/notice'
import type { StoredCheck } from '../model/store'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, ButtonCell, Cell, Navigation, Subheadline } from '@telegram-apps/telegram-ui'
import { ExternalLink, Share, Ticket, TicketCheck, Undo2 } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import { isAuthCancelled, useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { listStagger, navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, shareURL, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { InsetSection, NumberedCell, SettingsIcon } from '@/shared/ui/walt'
import { tronscanAddressLink } from '../../model/format'
import { useSocialSheetStore } from '../../model/sheet'
import { useNumberFormat } from '../../model/useNumberFormat'
import { Amount } from '../../ui/kit/Amount'
import { Illustration } from '../../ui/kit/Illustration'
import { InfoRows } from '../../ui/kit/InfoRows'
import { PageIntro } from '../../ui/kit/PageIntro'
import { useSnack } from '../../ui/kit/Snack'
import { getCheckChainState } from '../model/chain'
import { buildCheckLink } from '../model/check-key'
import { useCheckFlowStore } from '../model/flow'
import { useChecksNotice } from '../model/notice'
import { decryptCheckKey, listChecks, updateCheck } from '../model/store'
import { sweepCheck } from '../model/sweep'
import '../../ui/social.css'

/** Live status refresh while the list is open. */
const REFRESH_MS = 15_000
/** TRX below this is not worth a reclaim (it pays its own bandwidth). */
const DUST_SUN = 300_000
/** A check stays "Creating" this long after its key was saved (activation takes up to a minute or two). */
const CREATING_MS = 5 * 60_000

type CheckStatus = 'loading' | 'unclaimed' | 'creating' | 'funding' | 'claimed' | 'reclaimed' | 'trxOnly' | 'notFunded' | 'unknown'

function checkStatus(check: StoredCheck, state: CheckChainState | undefined, isError: boolean): CheckStatus {
  if (!state)
    return isError ? 'unknown' : 'loading'
  if (state.usdt > 0)
    return 'unclaimed'
  // Still being created on this device (or interrupted a moment ago): no actions yet.
  if (check.status === 'creating' && Date.now() - check.createdAt < CREATING_MS)
    return 'creating'
  // Funding outcome unknown: the USDT may still land. Not "claimed", no TRX-only reclaim yet.
  if (check.fundPendingUntil && Date.now() < check.fundPendingUntil)
    return 'funding'
  if (state.trxSun > DUST_SUN && check.status !== 'funded')
    return 'trxOnly'
  if (check.status === 'reclaimed')
    return 'reclaimed'
  if (check.status === 'funded')
    return 'claimed'
  return 'notFunded'
}

/**
 * A reclaim whose outcome was unknown may still land: block a second sweep for
 * a while (it would burn the check's TRX reserve). Session memory is enough:
 * after a restart the chain state shows the result.
 */
const RECLAIM_HOLD_MS = 2 * 60_000
const reclaimHolds = new Map<string, number>()
function markReclaimInFlight(address: string) {
  reclaimHolds.set(address, Date.now() + RECLAIM_HOLD_MS)
}
function reclaimInFlight(address: string) {
  return (reclaimHolds.get(address) ?? 0) > Date.now()
}

function useCheckState(address: string) {
  return useQuery({
    queryKey: ['check-state', address],
    queryFn: () => getCheckChainState(address),
    retry: 1,
    refetchInterval: REFRESH_MS,
    staleTime: 10_000,
  })
}

/**
 * "Your checks" (spec 016): every check this wallet created, with its live
 * on-chain status. A row opens the check: re-share while unclaimed, Reclaim
 * to take the money back. "New check" is the one primary action.
 */
export function ChecksPage() {
  const { t } = useTranslation()
  const resetFlow = useCheckFlowStore(s => s.set)
  const checks = useQuery({ queryKey: ['my-checks'], queryFn: listChecks })
  const { snack, show } = useSnack()
  const notice = useChecksNotice(s => s.notice)
  useEffect(() => {
    const next = notice && useChecksNotice.getState().take()
    if (next)
      show(next.text, { tone: next.tone })
  }, [notice, show])
  const [open, setOpenState] = useState<StoredCheck | null>(null)
  const setSheetOpen = useSocialSheetStore(st => st.setOpen)
  const sheetOpen = useSocialSheetStore(st => st.open)
  const setOpen = (c: StoredCheck | null) => {
    setOpenState(c)
    setSheetOpen(!!c)
  }
  useEffect(() => () => setSheetOpen(false), [setSheetOpen])

  const create = () => {
    resetFlow({ phase: 'idle' })
    navigateForward(ROUTES.CHECKS_NEW)
  }
  const isNative = useMainButton(sheetOpen ? null : { text: t('social.checks.new', 'New check'), onClick: create })
  const list = checks.data ?? []

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-5 [&>*]:shrink-0" data-testid="checks-page">
      <PageIntro
        className="!pb-1 pt-2"
        illustration="check"
        title={t('social.checks.title', 'Checks')}
        lead={t('social.checks.lead', 'Send USDT as a link. Your friend claims it into their own Gasless wallet.')}
      />

      {checks.isLoading && <Skeleton className="h-[136px] rounded-input" />}

      {checks.isError && (
        <ErrorState title={t('social.checks.listFailed', 'Could not load your checks')} actions={<Button mode="bezeled" size="m" onClick={() => checks.refetch()}>{t('social.common.retry', 'Try again')}</Button>} />
      )}

      <InsetSection>
        <Cell
          multiline
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon color="purple"><TicketCheck /></SettingsIcon>}
          subtitle={<span className="text-ds-text-secondary">{t('social.checks.haveLinkFacts', 'Paste or scan the link you got')}</span>}
          after={<Navigation />}
          onClick={() => navigateForward(ROUTES.CLAIM_CHECK)}
        >
          {t('social.checks.haveLink', 'Claim a check')}
        </Cell>
      </InsetSection>

      {checks.isSuccess && list.length === 0 && (
        <InsetSection header={t('social.checks.howTitle', 'How checks work')} data-testid="checks-empty">
          <m.div variants={listStagger.container} initial="hidden" animate="show">
            {[
              { n: 1, title: t('social.checks.how1', 'Pick an amount'), sub: t('social.checks.how1Sub', 'The USDT moves into a one-time check wallet.') },
              { n: 2, title: t('social.checks.how2', 'Send the link privately'), sub: t('social.checks.how2Sub', 'Whoever opens it first claims it.') },
              { n: 3, title: t('social.checks.how3', 'Take it back any time'), sub: t('social.checks.how3Sub', 'Reclaim here until it is claimed.') },
            ].map(row => (
              <m.div key={row.n} variants={listStagger.item}>
                <NumberedCell n={row.n} title={row.title} subtitle={row.sub} />
              </m.div>
            ))}
          </m.div>
        </InsetSection>
      )}

      {list.length > 0 && (
        <InsetSection header={t('social.checks.mine', 'Your checks')} data-testid="my-checks">
          <m.div variants={listStagger.container} initial="hidden" animate="show">
            {list.map(c => (
              <m.div key={c.address} variants={listStagger.item}>
                <CheckRow check={c} onOpen={() => setOpen(c)} />
              </m.div>
            ))}
          </m.div>
        </InsetSection>
      )}

      <div className="mt-auto">
        {!isNative && <Button mode="filled" size="l" stretched onClick={create}>{t('social.checks.new', 'New check')}</Button>}
      </div>

      <FloatingSheet

        className="!bg-ds-bg"
        open={!!open}
        onOpenChange={o => !o && setOpen(null)}
        title={t('social.checks.detailTitle', 'Check')}
      >
        {open && <CheckDetail check={open} onDone={() => setOpen(null)} />}
      </FloatingSheet>
      {snack}
    </div>
  )
}

function StatusLabel({ status }: { status: CheckStatus }) {
  const { t } = useTranslation()
  const map: Record<CheckStatus, { text: string, tone: string }> = {
    loading: { text: '', tone: '' },
    unclaimed: { text: t('social.checks.statusUnclaimed', 'Waiting to be claimed'), tone: 'text-[color:var(--social-link)]' },
    claimed: { text: t('social.checks.statusClaimed', 'Claimed'), tone: 'text-ds-success' },
    reclaimed: { text: t('social.checks.statusReclaimed', 'Reclaimed'), tone: 'text-ds-text-secondary' },
    creating: { text: t('social.checks.statusCreating', 'Creating…'), tone: 'text-ds-text-secondary' },
    funding: { text: t('social.checks.statusFunding', 'Funding · look again in a few minutes'), tone: 'text-ds-text-secondary' },
    trxOnly: { text: t('social.checks.statusTrxOnly', 'Not finished · TRX to reclaim'), tone: 'text-ds-warning' },
    notFunded: { text: t('social.checks.statusNotFunded', 'Not funded'), tone: 'text-ds-text-secondary' },
    unknown: { text: t('social.checks.statusUnknown', 'Status unavailable'), tone: 'text-ds-text-secondary' },
  }
  if (status === 'loading')
    return <Skeleton className="inline-block h-4 w-28 align-middle" />
  return <span className={map[status].tone}>{map[status].text}</span>
}

function CheckRow({ check, onOpen }: { check: StoredCheck, onOpen: () => void }) {
  const { i18n } = useTranslation()
  const f = useNumberFormat()
  const state = useCheckState(check.address)
  const status = checkStatus(check, state.data, state.isError)
  const date = new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' }).format(new Date(check.createdAt))
  return (
    <Cell
      multiline
      Component="button"
      type="button"
      className="w-full text-left"
      data-testid="check-row"
      before={(
        <span aria-hidden className={cn('flex size-10 items-center justify-center rounded-full', status === 'unclaimed' ? 'bg-ds-accent-tint text-ds-link' : 'bg-ds-fill text-ds-text-secondary')}>
          <Ticket className="size-5" />
        </span>
      )}
      subtitle={<StatusLabel status={status} />}
      after={(
        <span className="flex items-center gap-1 whitespace-nowrap text-ds-text-secondary">
          {date}
          <Navigation />
        </span>
      )}
      onClick={() => {
        hapticImpact('light')
        onOpen()
      }}
    >
      <span className="tabular">{f.usdt(check.amount)}</span>
    </Cell>
  )
}

function CheckDetail({ check, onDone }: { check: StoredCheck, onDone: () => void }) {
  const notify = (text: string, opts: { tone: ChecksNotice['tone'] }) => useChecksNotice.getState().post({ text, tone: opts.tone })
  const reclaimRunning = useChecksNotice(s => s.busy.includes(check.address))
  const { t, i18n } = useTranslation()
  const f = useNumberFormat()
  const { authenticate } = useAuth()
  const wallet = useWallet()
  const user = useUser()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<'share' | 'reclaim' | null>(null)
  const state = useCheckState(check.address)
  const status = checkStatus(check, state.data, state.isError)
  const canReclaim = !reclaimRunning && !reclaimInFlight(check.address) && status !== 'funding' && status !== 'creating' && status !== 'loading' && (status === 'unclaimed' || status === 'trxOnly' || (state.data?.trxSun ?? 0) > DUST_SUN)

  /** Decrypts the check key with the passcode. The passcode screen replaces this page for a moment. */
  const withKey = async (kind: 'share' | 'reclaim', fn: (key: string) => Promise<void>) => {
    setBusy(kind)
    try {
      const passcode = await authenticate({ redirectTo: ROUTES.CHECKS })
      if (passcode)
        await fn(decryptCheckKey(check, passcode))
    }
    catch (error) {
      // Back on the passcode screen: nothing to say.
      if (isAuthCancelled(error))
        return
      hapticNotify('error')
      notify(t('social.checks.keyError', 'Could not unlock this check. It was created with another passcode.'), { tone: 'error' })
    }
    finally {
      setBusy(null)
    }
  }

  const reshare = () => withKey('share', async (key) => {
    shareURL(buildCheckLink(key), t('social.checks.shareText', { defaultValue: 'Here is {{amount}} for you. Open the link to claim it in Gasless. Do not forward it.', amount: f.usdt(check.amount) }))
  })

  const reclaim = () => withKey('reclaim', async (key) => {
    if (!user || useChecksNotice.getState().busy.includes(check.address))
      return
    useChecksNotice.getState().setBusy(check.address, true)
    const outcome = await sweepCheck({ checkKey: key, to: wallet.address, userId: user.id, allowTrxOnly: true })
    if (outcome.status === 'busy') {
      useChecksNotice.getState().setBusy(check.address, false)
      return
    }
    if (outcome.status === 'success') {
      await updateCheck(check.address, { status: 'reclaimed' })
      hapticNotify('success')
      notify(t('social.checks.reclaimed', { defaultValue: '{{amount}} is back in your wallet', amount: f.usdt(outcome.amount) }), { tone: 'success' })
    }
    else if (outcome.status === 'success-trx') {
      await updateCheck(check.address, { status: 'reclaimed' })
      notify(t('social.checks.reclaimedTrx', { defaultValue: '{{trx}} is back in your wallet', trx: f.trx(outcome.trx) }), { tone: 'success' })
    }
    else if (outcome.status === 'empty') {
      notify(t('social.checks.alreadyEmpty', 'This check is already empty. It was claimed.'), { tone: 'info' })
    }
    else if (outcome.status === 'indeterminate') {
      markReclaimInFlight(check.address)
      notify(t('social.checks.maybeSent', 'Processing. It may already be done, so do not retry. Look again in a minute.'), { tone: 'info' })
    }
    else if (outcome.status === 'underfunded') {
      notify(t('social.checks.underfunded', { defaultValue: 'The check cannot pay its own fee ({{need}} needed).', need: f.trx(outcome.needTrx) }), { tone: 'error' })
    }
    else {
      hapticNotify('error')
      notify(t('social.checks.reclaimFailed', 'Reclaim failed. Nothing was sent. Try again.'), { tone: 'error' })
    }
    useChecksNotice.getState().setBusy(check.address, false)
    await qc.invalidateQueries({ queryKey: ['check-state', check.address] })
    await qc.invalidateQueries({ queryKey: ['my-checks'] })
    onDone()
  })

  const created = new Intl.DateTimeFormat(i18n.language, { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(check.createdAt))

  // The sheet's main action goes to the MainButton: re-share while unclaimed,
  // otherwise Reclaim. The other action stays in the sheet as a tinted button.
  const mainAction = status === 'unclaimed' ? 'share' : canReclaim ? 'reclaim' : null
  const isNative = useMainButton(mainAction === 'share'
    ? { text: t('social.checks.reshare', 'Send the link again'), onClick: () => void reshare(), loading: busy === 'share', enabled: !busy }
    : mainAction === 'reclaim'
      ? { text: t('social.checks.reclaim', 'Reclaim to my wallet'), onClick: () => void reclaim(), loading: busy === 'reclaim', enabled: !busy }
      : null)
  const inSheet = (action: 'share' | 'reclaim') => !isNative || mainAction !== action

  return (
    <div className="social-ink flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2" data-testid="check-detail">
      <div className="flex flex-col items-center gap-1 text-center">
        <Illustration name="check" size={64} />
        <Amount className="mt-2">{f.usdt(check.amount)}</Amount>
        <Subheadline level="1" Component="p"><StatusLabel status={status} /></Subheadline>
      </div>
      <InfoRows
        rows={[
          { key: 'created', label: t('social.checks.createdAt', 'Created'), value: created },
          { key: 'holds', label: t('social.checks.holds', 'Holds now'), value: state.data ? `${f.usdt(state.data.usdt)} · ${f.trx(state.data.trx)}` : <Skeleton className="h-5 w-24" /> },
        ]}
      />
      {status === 'unclaimed' && (
        <InlineStatus tone="info">{t('social.checks.raceNote', 'If your friend claims it while you reclaim, whoever is first gets it.')}</InlineStatus>
      )}
      <div className="flex flex-col gap-2">
        {status === 'unclaimed' && inSheet('share') && (
          <Button mode="bezeled" size="l" stretched loading={busy === 'share'} disabled={!!busy} before={<Share className="size-5" aria-hidden />} onClick={() => void reshare()}>
            {t('social.checks.reshare', 'Send the link again')}
          </Button>
        )}
        {canReclaim && inSheet('reclaim') && (
          <Button mode="bezeled" size="l" stretched loading={busy === 'reclaim'} disabled={!!busy} before={<Undo2 className="size-5" aria-hidden />} onClick={() => void reclaim()} data-testid="check-reclaim">
            {t('social.checks.reclaim', 'Reclaim to my wallet')}
          </Button>
        )}
        <ButtonCell
          Component="a"
          href={tronscanAddressLink(check.address)}
          target="_blank"
          rel="noreferrer"
          before={<ExternalLink className="size-5" aria-hidden />}
          className="!justify-center"
        >
          {t('social.checks.viewOnChain', 'View the check on Tronscan')}
        </ButtonCell>
      </div>
    </div>
  )
}
