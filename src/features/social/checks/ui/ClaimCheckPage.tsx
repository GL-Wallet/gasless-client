import { getTronscanLink } from '@/entities/transaction'
import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { getErrorInfo } from '@/shared/lib/api-error'
import { listStagger } from '@/shared/lib/motion'
import { hapticNotify, scanQrCode, useMainButton } from '@/shared/lib/telegram'
import { ErrorState } from '@/shared/ui/error-state'
import { Skeleton } from '@/shared/ui/skeleton'
import { InlineStatus } from '@/shared/ui/status'
import { InsetSection, NumberedCell } from '@/shared/ui/walt'
import { useQuery } from '@tanstack/react-query'
import { Button, Caption, Cell, Headline, IconButton, Input, Placeholder, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { Check, ClipboardPaste, ExternalLink, ScanLine, X } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useChainStatus } from '../../model/useChainStatus'
import { useNumberFormat } from '../../model/useNumberFormat'
import { Amount } from '../../ui/kit/Amount'
import { PageIntro } from '../../ui/kit/PageIntro'
import { ResultSticker } from '../../ui/kit/ResultSticker'
import { Steps } from '../../ui/kit/Steps'
import { getCheckChainState } from '../model/chain'
import { addressFromKey, parseCheckInput } from '../model/check-key'
import { listChecks } from '../model/store'
import { sweepCheck } from '../model/sweep'
import '../../ui/social.css'

type ClaimResult =
  | { kind: 'sent', txid: string, amount: number }
  | { kind: 'empty' | 'underfunded' | 'unknown' | 'failed', error?: unknown }

/**
 * Claim a check (spec 003 §5, redesign spec 016). The key arrives by paste or
 * QR scan, never in start_param. The app shows what the check holds on chain,
 * then "Claim X USDT" signs with the check key; the check pays its own fee.
 */
export function ClaimCheckPage() {
  const { t } = useTranslation()
  const f = useNumberFormat()
  const wallet = useWallet()
  const user = useUser()
  const [input, setInput] = useState('')
  const [claiming, setClaiming] = useState(false)
  const [result, setResult] = useState<ClaimResult | null>(null)

  const key = useMemo(() => parseCheckInput(input), [input])
  const checkAddress = useMemo(() => {
    if (!key)
      return null
    try {
      return addressFromKey(key)
    }
    catch {
      return null // e.g. an all-zero key: not a valid secp256k1 private key
    }
  }, [key])

  const state = useQuery({
    queryKey: ['claim-check-state', checkAddress],
    queryFn: () => getCheckChainState(checkAddress!),
    enabled: !!checkAddress,
    retry: 1,
  })

  // A rejected link shows its start (the domain), where a wrong link is easiest to spot.
  const inputRef = useRef<HTMLInputElement>(null)
  const invalid = !!input && !checkAddress
  useEffect(() => {
    const el = inputRef.current
    if (invalid && el)
      requestAnimationFrame(() => el.scrollLeft = 0)
  }, [invalid, input])

  // A check this device created: claiming it is the same as Reclaim.
  const mine = useQuery({ queryKey: ['my-checks'], queryFn: listChecks, staleTime: 60_000 })
  const own = !!checkAddress && !!mine.data?.some(c => c.address === checkAddress)
  const amount = state.data?.usdt ?? 0
  // After an unknown outcome the claim may already be on its way: no second try from this screen.
  const canClaim = !!key && !!state.data && amount > 0 && !claiming && !!user && result?.kind !== 'unknown' && result?.kind !== 'underfunded'
  /** Synchronous guard: two MainButton taps can land before the re-render. */
  const inFlight = useRef(false)

  const claim = async () => {
    if (!key || !user || !canClaim || inFlight.current)
      return
    inFlight.current = true
    setClaiming(true)
    try {
      const outcome = await sweepCheck({ checkKey: key, to: wallet.address, userId: user.id })
      if (outcome.status === 'busy')
        return
      if (outcome.status === 'success') {
        setInput('') // the key leaves the screen as soon as it is used
        setResult({ kind: 'sent', txid: outcome.txid, amount: outcome.amount })
        return
      }
      hapticNotify(outcome.status === 'indeterminate' ? 'warning' : 'error')
      setResult({
        kind: outcome.status === 'indeterminate' ? 'unknown' : outcome.status === 'rejected' ? 'failed' : outcome.status === 'empty' ? 'empty' : 'underfunded',
        error: 'error' in outcome ? outcome.error : undefined,
      })
    }
    finally {
      inFlight.current = false
      setClaiming(false)
    }
  }

  // One hook drives the MainButton for the whole flow (a child calling it too
  // would be overridden by this parent's effect): Claim, then Done.
  const isNative = useMainButton(result?.kind === 'sent'
    ? { text: t('social.common.done', 'Done'), onClick: () => navigate(ROUTES.HOME) }
    : result?.kind === 'unknown'
      ? { text: t('social.pay.history', 'Open history'), onClick: () => navigate(`${ROUTES.TRANSACTIONS}/USDT`) }
      : {
          text: amount > 0 ? t('social.claim.buttonAmount', { defaultValue: 'Claim {{amount}}', amount: f.usdt(amount) }) : t('social.claim.button', 'Claim'),
          onClick: () => void claim(),
          enabled: canClaim,
          loading: claiming,
        })

  if (result?.kind === 'sent')
    return <ClaimDone txid={result.txid} amount={result.amount} isNative={isNative} />

  const paste = async () => {
    try {
      setInput((await navigator.clipboard.readText()).trim())
    }
    catch {
      // Clipboard read refused: the user can paste into the field by hand.
    }
  }

  const scan = async () => {
    const text = await scanQrCode(t('social.claim.scanText', 'Scan the check QR code')).catch(() => undefined)
    if (text)
      setInput(text.trim())
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-4 [&>*]:shrink-0" data-testid="claim-page" data-sentry-block>
      <PageIntro
        className="pt-2"
        illustration="check-claim"
        title={t('social.claim.title', 'Claim a check')}
        lead={t('social.claim.lead', 'Paste the check link. The USDT lands in this wallet and the check pays the fee.')}
      />

      {checkAddress
        ? (
            <Section footer={t('social.claim.safety', 'Claiming never needs your recovery phrase or passcode. Anyone who asks for them is a scammer.')}>
              <Cell
                data-testid="claim-input-ok"
                multiline
                before={<span className="flex size-10 items-center justify-center rounded-full bg-ds-success-bg text-ds-success"><Check className="size-5" aria-hidden /></span>}
                subtitle={<span className="text-ds-text-secondary">{t('social.claim.linkOkHint', 'Only this screen sees it')}</span>}
                after={(
                  <IconButton mode="plain" size="l" className="!size-11" aria-label={t('social.claim.clear', 'Remove the link')} onClick={() => setInput('')}>
                    <X className="size-5 text-ds-text-secondary" />
                  </IconButton>
                )}
              >
                {t('social.claim.linkOk', 'Check link added')}
              </Cell>
            </Section>
          )
        : (
            <Section footer={t('social.claim.safety', 'Claiming never needs your recovery phrase or passcode. Anyone who asks for them is a scammer.')}>
              <div className="social-field">
                <Input
                  ref={inputRef}
                  data-testid="claim-input"
                  aria-label={t('social.claim.inputLabel', 'Check link')}
                  placeholder={t('social.claim.placeholder', 'Check link')}
                  value={input}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={e => setInput(e.target.value)}
                  status={input && !checkAddress ? 'error' : undefined}
                  after={(
                    <span className="flex gap-2">
                      <IconButton mode="plain" size="l" className="!size-11" aria-label={t('social.claim.paste', 'Paste')} onClick={() => void paste()}>
                        <ClipboardPaste className="size-5" />
                      </IconButton>
                      <IconButton mode="plain" size="l" className="!size-11" aria-label={t('social.claim.scan', 'Scan QR code')} onClick={() => void scan()}>
                        <ScanLine className="size-5" />
                      </IconButton>
                    </span>
                  )}
                />
              </div>
            </Section>
          )}
      {input && !checkAddress && (
        <Subheadline level="1" Component="p" className="-mt-2 px-4 text-ds-danger" role="alert">{t('social.claim.invalid', 'This is not a Gasless check link. Copy the whole link again.')}</Subheadline>
      )}

      {!checkAddress && (
        <InsetSection header={t('social.claim.howTitle', 'What happens')}>
          <m.div variants={listStagger.container} initial="hidden" animate="show">
            {[
              { n: 1, title: t('social.claim.how1', 'Paste or scan the link'), sub: t('social.claim.how1Sub', 'You see the amount before you claim.') },
              { n: 2, title: t('social.claim.how2', 'Tap Claim'), sub: t('social.claim.how2Sub', 'The check pays the network fee, not you.') },
              { n: 3, title: t('social.claim.how3', 'The USDT lands here'), sub: t('social.claim.how3Sub', 'Usually in under a minute.') },
            ].map(row => (
              <m.div key={row.n} variants={listStagger.item}>
                <NumberedCell n={row.n} title={row.title} subtitle={row.sub} />
              </m.div>
            ))}
          </m.div>
        </InsetSection>
      )}

      {checkAddress && (
        <section className="walt-card flex min-h-[148px] flex-col items-center justify-center gap-1 px-5 py-6 text-center" data-testid="claim-preview" aria-live="polite">
          {state.isLoading && (
            <>
              <Skeleton className="h-5 w-24" />
              <Skeleton className="mt-2 h-11 w-44" />
            </>
          )}
          {state.isError && (
            <ErrorState title={t('social.claim.loadError', 'Could not load the check')} error={getErrorInfo(state.error)} actions={<Button mode="bezeled" size="m" onClick={() => state.refetch()}>{t('social.common.retry', 'Try again')}</Button>} />
          )}
          {state.data && amount > 0 && (
            <>
              <Subheadline level="1" Component="p" className="text-ds-text-secondary">{t('social.claim.holds', 'This check holds')}</Subheadline>
              <Amount>{f.usdt(amount)}</Amount>
              <Caption level="1" Component="p" className="text-ds-text-secondary">{t('social.claim.to', { defaultValue: 'Goes to {{name}}', name: wallet.name })}</Caption>
            </>
          )}
          {state.data && amount === 0 && (
            <>
              <Headline weight="2" Component="p" className="text-ds-text">{t('social.claim.emptyTitle', 'Already claimed')}</Headline>
              <Subheadline level="1" Component="p" className="text-ds-text-secondary">{t('social.claim.empty', 'This check is empty. Someone claimed it, or the sender took it back.')}</Subheadline>
            </>
          )}
        </section>
      )}

      {own && <InlineStatus tone="info">{t('social.claim.own', 'You created this check. Claiming it takes the USDT back to this wallet.')}</InlineStatus>}
      {result?.kind === 'underfunded' && <InlineStatus tone="danger" title={t('social.claim.underfundedTitle', 'The check cannot pay its fee')}>{t('social.claim.underfunded', 'Ask the sender to reclaim it and send a new one.')}</InlineStatus>}
      {result?.kind === 'empty' && <InlineStatus tone="info">{t('social.claim.empty', 'This check is empty. Someone claimed it, or the sender took it back.')}</InlineStatus>}
      {result?.kind === 'unknown' && (
        <ErrorState tone="warning" title={t('social.claim.unknownTitle', 'Your claim may already be on its way')} description={t('social.claim.unknown', 'Do not claim again. Check your history in a minute.')} error={getErrorInfo(result.error)} />
      )}
      {result?.kind === 'failed' && (
        <ErrorState title={t('social.claim.failedTitle', 'The claim did not go through')} description={t('social.claim.failed', 'Nothing was moved. Try again.')} error={getErrorInfo(result.error)} />
      )}

      <div className="mt-auto">
        {!isNative && (
          <Button mode="filled" size="l" stretched disabled={!canClaim} loading={claiming} onClick={() => void claim()}>
            {t('social.claim.button', 'Claim')}
          </Button>
        )}
      </div>
    </div>
  )
}

function ClaimDone({ txid, amount, isNative }: { txid: string, amount: number, isNative: boolean }) {
  const { t } = useTranslation()
  const f = useNumberFormat()
  const status = useChainStatus(txid)
  const confirmed = status === 'confirmed'

  useEffect(() => {
    if (status === 'failed')
      hapticNotify('error')
  }, [confirmed, status])

  if (status === 'failed') {
    return (
      <ErrorState className="w-full" title={t('social.claim.chainFailed', 'The network rejected the claim')} description={t('social.claim.chainFailedHint', 'The USDT is still in the check. Open the check link again to retry.')} errorId={txid} />
    )
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col gap-4 pt-6 [&>*]:shrink-0" data-testid="claim-done">
      <Placeholder
        className="!px-2"
        header={<span aria-live="polite">{confirmed ? t('social.claim.done', 'Claimed') : t('social.claim.claiming', 'Claiming…')}</span>}
        description={(
          <span className="flex flex-col items-center gap-1">
            <Amount tone={confirmed ? 'success' : 'default'}>{`+${f.usdt(amount)}`}</Amount>
            <span className="text-ds-text-secondary">
              {confirmed ? t('social.claim.doneText', 'The USDT is in your wallet.') : t('transaction.outcome.submitted.description', 'Waiting for the TRON network to confirm it. You can leave this screen.')}
            </span>
          </span>
        )}
      >
        {/* Sticker slot: the check pops in only once the chain confirms. */}
        <ResultSticker confirmed={confirmed} />
      </Placeholder>
      <Section>
        <Steps
          steps={[
            t('social.claim.stepChecked', 'Check link verified'),
            t('social.pay.stepSent', 'Sent to the TRON network'),
            confirmed ? t('social.pay.stepConfirmed', 'Confirmed on chain') : t('social.pay.stepConfirming', 'Waiting for confirmation'),
          ]}
          current={2}
          done={confirmed}
        />
      </Section>
      <div className="flex justify-center">
        <Button Component="a" href={getTronscanLink(txid)} target="_blank" rel="noreferrer" mode="plain" size="m" className="min-h-11" before={<ExternalLink className="size-4" aria-hidden />}>
          {t('transaction.viewInExplorer', 'View in explorer')}
        </Button>
      </div>
      <div className="mt-auto w-full">
        {!isNative && <Button mode="filled" size="l" stretched onClick={() => navigate(ROUTES.HOME)}>{t('social.common.done', 'Done')}</Button>}
      </div>
    </div>
  )
}
