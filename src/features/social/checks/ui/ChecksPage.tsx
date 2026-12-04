import type { StoredCheck } from '../model/store'
import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import { api } from '@/kernel/api'
import { useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { shareUrl } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { CopyToClipboard } from '@/shared/ui/copy-to-clipboard'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Share2, Ticket } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { navigate } from 'wouter/use-browser-location'
import { shortAddress } from '../../model/format'
import { getCheckChainState } from '../model/chain'
import { buildCheckLink } from '../model/check-key'
import { checkCostTrx } from '../model/cost'
import { useCheckFlowStore } from '../model/flow'
import { decryptCheckKey, listChecks } from '../model/store'
import { sweepCheck } from '../model/sweep'
import { useCreateCheck } from '../model/useCreateCheck'
import { CheckWarnings } from './CheckWarnings'

/** Create / list / reclaim checks (VITE_FF_CHECKS). Prototype: strong warnings. */
export function ChecksPage() {
  const { t } = useTranslation()
  const { flow, set } = useCheckFlowStore()

  return (
    <div className="flex-1 flex flex-col gap-5">
      <PageHeader
        title={t('social.checks.title', 'Checks')}
        description={t('social.checks.description', 'Send USDT as a link. The friend opens it and claims to their own Gasless wallet, with no TRX needed.')}
      />

      {flow.phase === 'working' && (
        <div className="flex items-center gap-3 rounded-lg border p-4 text-sm" data-testid="check-working">
          <Loader2 className="size-5 animate-spin" />
          {flow.step}
        </div>
      )}

      {flow.phase === 'created' && (
        <CreatedCheck flow={flow} onDone={() => set({ phase: 'idle' })} />
      )}

      {flow.phase === 'error' && (
        <div className="rounded-lg border border-destructive/60 p-4 space-y-2 text-sm">
          <p className="font-medium">{t('social.checks.failed', 'The check was not completed')}</p>
          <p className="text-muted-foreground">{flow.message}</p>
          <Button size="sm" variant="outline" onClick={() => set({ phase: 'idle' })}>
            {t('social.common.ok', 'OK')}
          </Button>
        </div>
      )}

      {flow.phase === 'idle' && <CreateCheckForm />}

      <MyChecks />

      <Button variant="ghost" className="gap-2" onClick={() => navigate(ROUTES.CLAIM_CHECK)}>
        <Ticket className="size-4" />
        {t('social.checks.haveLink', 'I received a check')}
      </Button>
    </div>
  )
}

function CreateCheckForm() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const createCheck = useCreateCheck()
  const [amount, setAmount] = useState('')
  const [accepted, setAccepted] = useState(false)
  const parsed = Number(amount)

  // Fee to an empty address = the worst case used for both funding and claim.
  const { data: emptyFee } = useQuery({
    queryKey: ['check-empty-fee'],
    queryFn: async () => (await api.transferInfo('T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb')).fee,
    retry: false,
    staleTime: 5 * 60_000,
  })
  const cost = emptyFee ? checkCostTrx(emptyFee) : null
  const valid = parsed >= 1 && parsed <= wallet.balances.USDT && accepted

  return (
    <div className="space-y-4">
      <CheckWarnings />
      <div className="relative">
        <Input
          type="number"
          inputMode="decimal"
          min="1"
          step="any"
          placeholder={t('social.checks.amount', 'Amount')}
          value={amount}
          onChange={e => setAmount(e.target.value)}
          className="h-14 text-lg bg-transparent dark:border-white/40 pr-16"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">USDT</span>
      </div>
      <p className="text-xs text-muted-foreground" data-testid="check-cost">
        {cost
          ? t('social.checks.cost', 'Network fees, paid now in TRX: about {{total}} TRX (activation, funding, and the friend’s claim). Your TRX: {{have}}.', {
              total: cost.total.toFixed(1),
              have: wallet.balances.TRX,
            })
          : t('social.checks.costUnknown', 'Network fees are paid now in TRX (activation, funding, and the friend’s claim).')}
      </p>
      <label className="flex items-start gap-3 text-sm">
        <Checkbox checked={accepted} onCheckedChange={v => setAccepted(v === true)} className="mt-0.5" />
        <span>{t('social.checks.accept', 'I understand that anyone with the link can take this money.')}</span>
      </label>
      <Button className="w-full" disabled={!valid} onClick={() => createCheck(parsed)}>
        {t('social.checks.create', 'Create check')}
      </Button>
    </div>
  )
}

function CreatedCheck({ flow, onDone }: {
  flow: { link: string, amount: number, address: string, pending?: boolean }
  onDone: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="rounded-lg border p-4 space-y-4" data-testid="check-created">
      <p className="text-lg font-semibold text-center">
        {t('social.checks.created', 'Check for {{amount}} USDT is ready', { amount: flow.amount })}
      </p>
      {flow.pending && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          {t('social.checks.pending', 'The USDT transfer is still processing. Check the status in “Your checks” before sharing.')}
        </p>
      )}
      <div className="self-center mx-auto w-fit p-3 rounded-md bg-white">
        <QRCode value={flow.link} size={160} />
      </div>
      <p className="text-xs text-amber-600 dark:text-amber-400">
        {t('social.checks.linkIsMoney', 'This link is the money. Share it with one person, privately.')}
      </p>
      <div className="flex gap-2">
        <Button
          className="flex-1 gap-2"
          onClick={() => shareUrl(flow.link, t('social.checks.shareText', 'Here is {{amount}} USDT for you. Open the link and claim it in Gasless (no TRX needed). Do not forward it.', { amount: flow.amount }))}
        >
          <Share2 className="size-4" />
          {t('social.checks.share', 'Send privately')}
        </Button>
        <Button variant="outline" className="px-4" asChild>
          <span><CopyToClipboard value={flow.link} size={5} /></span>
        </Button>
      </div>
      <Button variant="ghost" className="w-full" onClick={onDone}>
        {t('social.common.done', 'Done')}
      </Button>
    </div>
  )
}

function MyChecks() {
  const { t } = useTranslation()
  const { data: checks = [] } = useQuery({ queryKey: ['my-checks'], queryFn: listChecks })
  if (!checks.length)
    return null
  return (
    <div className="space-y-2" data-testid="my-checks">
      <p className="text-sm font-medium">{t('social.checks.mine', 'Your checks')}</p>
      {checks.map(c => <CheckRow key={c.address} check={c} />)}
    </div>
  )
}

function CheckRow({ check }: { check: StoredCheck }) {
  const { t } = useTranslation()
  const { authenticate } = useAuth()
  const wallet = useWallet()
  const user = useUser()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)

  const { data: state, isLoading } = useQuery({
    queryKey: ['check-state', check.address],
    queryFn: () => getCheckChainState(check.address),
    retry: false,
    staleTime: 30_000,
  })

  const unclaimed = (state?.usdt ?? 0) > 0
  // TRX left after a failed funding or a claim can be recovered by the sender.
  const hasTrx = (state?.trxSun ?? 0) > 300_000
  const status = isLoading
    ? '…'
    : unclaimed
      ? t('social.checks.unclaimed', 'Not claimed')
      : check.status === 'funded'
        ? t('social.checks.claimed', 'Claimed or reclaimed')
        : t('social.checks.notFunded', 'Not funded')

  const withKey = async (fn: (key: string) => Promise<void>) => {
    setBusy(true)
    try {
      const passcode = await authenticate({ redirectTo: ROUTES.CHECKS })
      if (passcode)
        await fn(decryptCheckKey(check, passcode))
    }
    catch {
      toast.error(t('social.checks.keyError', 'Could not unlock this check'))
    }
    finally {
      setBusy(false)
    }
  }

  const reshare = () => withKey(async (key) => {
    shareUrl(buildCheckLink(key), t('social.checks.shareText', 'Here is {{amount}} USDT for you. Open the link and claim it in Gasless (no TRX needed). Do not forward it.', { amount: check.amount }))
  })

  const reclaim = () => withKey(async (key) => {
    if (!user)
      return
    const outcome = await sweepCheck({ checkKey: key, to: wallet.address, userId: user.id, allowTrxOnly: true })
    if (outcome.status === 'success')
      toast.success(t('social.checks.reclaimed', 'Reclaimed {{amount}} USDT', { amount: outcome.amount }))
    else if (outcome.status === 'success-trx')
      toast.success(t('social.checks.reclaimedTrx', 'Reclaimed {{trx}} TRX', { trx: outcome.trx }))
    else if (outcome.status === 'empty')
      toast(t('social.checks.alreadyEmpty', 'This check is already empty'))
    else if (outcome.status === 'indeterminate')
      toast(t('social.checks.maybeSent', 'Processing. It may already be done; do not retry. Check again in a minute.'))
    else if (outcome.status === 'underfunded')
      toast.error(t('social.checks.underfunded', 'The check does not hold enough TRX for the fee ({{need}} TRX needed)', { need: outcome.needTrx.toFixed(1) }))
    else
      toast.error(t('social.checks.reclaimFailed', 'Reclaim failed. Nothing was sent.'))
    qc.invalidateQueries({ queryKey: ['check-state', check.address] })
  })

  return (
    <div className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium">
          {check.amount}
          {' '}
          USDT
        </p>
        <p className="text-xs text-muted-foreground truncate">
          {new Date(check.createdAt).toLocaleDateString()}
          {' · '}
          {shortAddress(check.address)}
          {' · '}
          {status}
        </p>
      </div>
      {(unclaimed || hasTrx) && (
        <div className="flex gap-1 shrink-0">
          {unclaimed && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={reshare}>
              <Share2 className="size-4" />
            </Button>
          )}
          {(unclaimed || hasTrx) && (
            <Button size="sm" variant="outline" disabled={busy} onClick={reclaim}>
              {t('social.checks.reclaim', 'Reclaim')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
