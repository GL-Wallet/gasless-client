import type { ReactNode } from 'react'
import type { BuyAvailable, BuyConfigState, BuyStartReason } from '@/features/buy'
import type { ReceiveSource } from '@/shared/constants/routes'
import type { BuyEventProps } from '@/shared/lib/analytics'
import { Button, Caption, Chip, Section, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import copyToClipboard from 'copy-to-clipboard'
import { CircleCheck, Copy, ExternalLink, TriangleAlert } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { useWallet } from '@/entities/wallet'
import { canPay, defaultFiat, useBuyUsdt } from '@/features/buy'
import { parseFiatAmount, withinFiatLimits } from '@/features/buy/model/helpers'
import { MAX_INTEGER_DIGITS } from '@/features/wallet-actions/transfer/model/amount'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { hapticNotify, hapticSelection, openExternalLink } from '@/shared/lib/telegram'
import { AmountInput } from '@/shared/ui/form'
import { IconTile } from '@/shared/ui/icon-tile'
import { Skeleton } from '@/shared/ui/skeleton'
import { InsetSection } from '@/shared/ui/walt'
import { BuySoonPage } from './BuySoonPage'
import './receive-life.css'

const SOURCES: ReceiveSource[] = ['home', 'empty_state', 'asset']

/** Long enough for a config refetch to land, short enough that the button never sticks. */
const RETRY_HOLD_MS = 8000

/**
 * `buy_failed` props: the facade's own `BuyEventProps` shape (`fiat?`, `provider?`,
 * `reason?` — no amount, no address) plus `stage`. The union has `'failed'` but no
 * `'open-failed'`, so a checkout the browser refused to open is reported with the
 * union's own `'failed'` and `stage: 'open'` keeps the distinction, rather than
 * inventing a reason value the union forbids.
 */
interface BuyFailedProps extends BuyEventProps {
  stage?: 'open'
}

/** Props of one `buy_failed`. `reason` is the closed `BuyStartReason`, never a free string. */
function buyFailedProps(reason: BuyStartReason, provider: string, stage?: 'open'): BuyFailedProps {
  return stage ? { reason, provider, stage } : { reason, provider }
}

/**
 * A generous cap for typed or pasted text: MAX_INTEGER_DIGITS digits, their
 * group separators and the cents. It is deliberately NOT a character filter:
 * silently dropping what the user typed (the old mask ate "1 000,50") leaves
 * them with a different amount and no explanation. The parse decides, and
 * anything it cannot read exactly is refused out loud.
 */
const MAX_AMOUNT_CHARS = MAX_INTEGER_DIGITS * 3

/**
 * Copy `value` and report whether it actually reached the clipboard.
 *
 * The same two paths `useCopyToClipboard` takes — the async Clipboard API and the
 * `copy-to-clipboard` fallback (the only one that returns a boolean: it is a real
 * `execCommand` copy) — but the outcome is the return value, not a
 * `setIsCopied(true)` fired before either attempt. Copying a checkout link is a
 * promise made in words ("Checkout link copied."), so the page never makes it on
 * a guess: the hook's own `copy` resolves `void` and cannot say.
 */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  }
  catch {
    // A denied permission or an unfocused document: the fallback can still copy.
  }
  return copyToClipboard(value)
}

/**
 * The `state` discriminant of a config answer, read through a cast: the union is
 * gaining members (`offline`) in a parallel change, so this must compile and
 * behave before and after it without a rewrite.
 */
function configKind(state: BuyConfigState): string {
  return (state as { state?: string }).state ?? ''
}

/**
 * The one state that carries a provider; every other state has no form to show.
 */
function availableOf(state: BuyConfigState): BuyAvailable | undefined {
  return configKind(state) === 'available' ? state as BuyAvailable : undefined
}

/**
 * What the page does with a config answer it cannot sell from: a failed READ
 * (or an offline client) is retryable, `unavailable` is the honest "no cards
 * here" fallback. Any state added to the union later lands on the fallback,
 * never on a blank page.
 */
function configVerdict(state: BuyConfigState): 'available' | 'retryable' | 'fallback' {
  const kind = configKind(state)
  if (kind === 'available')
    return 'available'
  return kind === 'error' || kind === 'offline' ? 'retryable' : 'fallback'
}

/**
 * The retry of a config state, or undefined when it has none (`available` never
 * does). Read through a cast so this compiles whether the union gives `retry` to
 * every failure state or only to some: a caller that needs a retry checks the
 * result instead of assuming the shape.
 */
function retryOf(state: BuyConfigState): (() => void) | undefined {
  const retry = (state as { retry?: unknown }).retry
  return typeof retry === 'function' ? retry as () => void : undefined
}

/** "guardarian" -> "Guardarian": a provider name is a proper noun in every locale. */
function properCase(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Quick amounts that fit the provider's bounds (Walt amount chips): the round
 * numbers people spend in that currency, else the bounds themselves. Nothing
 * when the limits leave no room to choose.
 */
function presetAmounts(fiat: string, min?: number, max?: number): number[] {
  const base = fiat === 'UAH' ? [500, 1000, 2000, 5000] : [50, 100, 200, 500]
  const fits = base.filter(v => (min === undefined || v >= min) && (max === undefined || v <= max))
  if (fits.length >= 2)
    return fits
  const bounds = [min, max].filter((v): v is number => v !== undefined && v > 0)
  return [...new Set([...fits, ...bounds])].sort((a, b) => a - b).slice(0, 4)
}

/** The token icon with the network on its corner (Walt ref-16 hero). */
function BuyCoin({ badge }: { badge?: boolean }) {
  return (
    <span className="rl-coin-solo">
      <img src="/icons/usdt.png" alt="" className="rl-coin" />
      {badge && <img src="/icons/tron.png" alt="" className="rl-coin-solo__net" />}
    </span>
  )
}

/** Walt ref-14: the same page in its final shape while the config loads. */
function BuySkeleton() {
  return (
    <div className="rl-page flex w-full flex-col gap-5 [&>*]:shrink-0">
      <div aria-hidden className="flex flex-col items-center gap-4 pt-6">
        <Skeleton className="size-[72px] rounded-full" />
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-7 w-[160px] rounded-tile" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-8 w-[280px] rounded-pill" />
      </div>
      <div aria-hidden className="walt-card flex flex-col gap-4 p-4">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-7 w-40 self-end" />
        <div className="flex gap-2">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-11 flex-1 rounded-pill" />)}
        </div>
      </div>
      <div aria-hidden className="walt-card flex flex-col gap-3 p-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="flex justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** What went wrong and the one way forward ("Nothing was charged"). */
function BuyErrorCard({ title, body, retryLabel, onRetry, busy, tone = 'danger', extra }: {
  title: string
  body: string
  retryLabel: string
  onRetry: () => void
  busy?: boolean
  tone?: 'danger' | 'orange'
  /** A second way forward (copy the link) under the retry. */
  extra?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 walt-card p-4" aria-live="polite" data-testid="buy-error">
      <div className="flex items-start gap-3">
        <IconTile tone={tone} className="mt-0.5"><TriangleAlert /></IconTile>
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text weight="2" Component="span" className="!text-ds-text">{title}</Text>
          <Subheadline level="1" Component="span" className="!text-ds-text-secondary">{body}</Subheadline>
        </div>
      </div>
      <Button mode="bezeled" size="l" stretched disabled={busy} onClick={onRetry}>{retryLabel}</Button>
      {extra}
    </div>
  )
}

/**
 * A checkout already exists on the provider side: the page offers to reopen that
 * same one, never a fresh one. A second charge is then always an explicit choice.
 */
function CheckoutCard({ title, body, openLabel, changeLabel, onOpen, onChange }: {
  title: string
  body: string
  openLabel: string
  changeLabel: string
  onOpen: () => void
  onChange: () => void
}) {
  return (
    <section aria-live="polite" data-testid="buy-checkout" className="walt-card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <IconTile tone="green" className="mt-0.5"><CircleCheck /></IconTile>
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text weight="2" Component="span" className="!text-ds-text">{title}</Text>
          <Subheadline level="1" Component="span" className="!text-ds-text-secondary">{body}</Subheadline>
        </div>
      </div>
      <Button
        mode="filled"
        size="l"
        stretched
        data-testid="buy-checkout-open"
        before={<ExternalLink className="size-5" aria-hidden />}
        onClick={onOpen}
      >
        {openLabel}
      </Button>
      <Button mode="plain" size="l" stretched data-testid="buy-checkout-change" onClick={onChange}>{changeLabel}</Button>
    </section>
  )
}

/**
 * Receive ▸ Buy USDT: pay by card, get USDT on TRON (a ref-11 hub row, now a real
 * screen in the ref-16 shape). The provider sells the USDT and runs its own
 * checkout and identity check; Gasless asks the server for a checkout URL and
 * opens it, so the page always names the provider, the network and what it
 * cannot do.
 *
 * Availability is a server answer (`GET /buy/config`): `loading` keeps the final
 * shape on screen as a skeleton, a config-level `unavailable` (or any state this
 * screen does not know) renders the old BuySoon body, and only a server error
 * offers a retry. A `503` while starting is NOT that verdict: it is a retryable
 * provider outage, so the form stays.
 *
 * Once a checkout exists the purchase CTA is gone: the page reopens the same URL
 * or goes back to the form, so a stray tap can never buy the same amount twice.
 */
export function BuyUsdtPage() {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const query = new URLSearchParams(useSearch())
  const source = SOURCES.find(s => s === query.get('source')) ?? 'home'
  const purchase = useBuyUsdt({ address: wallet?.address ?? '' })
  const { config, startPurchase, isStarting } = purchase
  // `reset` belongs to the reshaped hook and did not exist before it: read it
  // through a cast, as with the config states, so the page compiles either way.
  const resetPurchase = (purchase as { reset?: () => void }).reset
  const [amountText, setAmountText] = useState('')
  const [fiatChoice, setFiatChoice] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  // A provider outage mid-purchase (a 503 while starting): retryable, not a region verdict.
  const [providerDown, setProviderDown] = useState(false)
  // The checkout the provider created: kept so the same one can be reopened.
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
  // The purchase started (the checkout opened): no live CTA from here on.
  const [started, setStarted] = useState(false)
  // The checkout exists but the link would not open (popup blocker, no browser).
  const [openFailed, setOpenFailed] = useState(false)
  // A config retry was pressed: the retry button stays disabled until the answer
  // is plausibly in. The hook does not expose `isFetching` yet (another
  // workstream adds it), so a local hold stands in for it — a timer, never a
  // flag, so a refetch that answers "still the same error" (and so changes no
  // state) cannot leave the button stuck for good.
  const [checking, setChecking] = useState(false)
  // Synchronous single-flight guard: a tap can land again before `isStarting`
  // re-renders (TanStack flushes `isPending` on a setTimeout, so it is false in
  // the same task as the tap) and `mutateAsync` does not dedupe. Without this,
  // leaving for the provider and tapping again buys the same amount twice.
  const submitting = useRef(false)
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const amountId = useId()

  useEffect(() => {
    track('receive_viewed', { source, method: 'buy' })
  }, [source])

  // The same guard as the address page: no wallet, no buy screen.
  useEffect(() => {
    if (!wallet)
      navigate(ROUTES.WALLET_SETUP, { replace: true })
  }, [wallet])

  useEffect(() => () => {
    if (retryTimer.current)
      clearTimeout(retryTimer.current)
  }, [])

  const checkAgain = (retry: () => void) => {
    if (checking)
      return
    setChecking(true)
    if (retryTimer.current)
      clearTimeout(retryTimer.current)
    retryTimer.current = setTimeout(() => setChecking(false), RETRY_HOLD_MS)
    retry()
  }

  if (!wallet)
    return null

  if (configKind(config) === 'loading')
    return <BuySkeleton />

  const available = availableOf(config)

  // Nothing to sell yet. `unavailable` is the honest fallback (no provider, an
  // older backend). A failed config READ is a card with a retry instead, because
  // that failure says nothing about this user's region — but only when there is
  // a retry to offer: a card whose one button cannot work is a dead end.
  const retryConfig = available ? undefined : retryOf(config)
  if (!available && (configVerdict(config) !== 'retryable' || !retryConfig)) {
    return (
      <BuySoonPage
        embedded
        title={t('buy.unavailable.title', 'Buying with a card isn\'t available yet')}
        lead={t('buy.unavailable.body', 'Card purchases aren\'t set up in your region yet. Get USDT another way.')}
      />
    )
  }

  if (!available) {
    return (
      <div className="rl-page flex w-full flex-col gap-5 [&>*]:shrink-0" data-testid="buy-usdt">
        <header className="relative flex flex-col items-center gap-4 pt-6 text-center">
          <span aria-hidden className="rl-ambient" />
          <BuyCoin />
          <Title level="1" weight="1" Component="h1" className="text-ds-text">{t('buy.title', 'Buy USDT')}</Title>
        </header>
        <BuyErrorCard
          title={t('buy.configError.title', 'Couldn\'t check availability')}
          body={t('buy.configError.body', 'Nothing was charged. Check your connection and try again.')}
          retryLabel={t('buy.error.retry', 'Try again')}
          onRetry={() => {
            if (retryConfig)
              checkAgain(retryConfig)
          }}
          busy={checking}
        />
      </div>
    )
  }

  const fiats = available.fiats
  const fiat = fiatChoice && fiats.includes(fiatChoice) ? fiatChoice : defaultFiat(available)
  const provider = properCase(available.provider)
  const fmt = (value: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(value)

  const amount = parseFiatAmount(amountText)
  // Typed as possibly-absent even though `BuyAvailable` requires the pair today:
  // an older config could still state only one bound, and the page must explain
  // a red CTA with whichever it has rather than silently drop the line.
  const min: number | undefined = available.minFiat
  const max: number | undefined = available.maxFiat
  // The single payability rule lives in features/buy: never a second copy here.
  const payable = Number.isFinite(amount) && canPay(amount, available)
  // Only the hint and the red limits line: the SAME bounds rule `canPay` applies
  // (`withinFiatLimits`), read for a finite amount. It stays narrower than
  // `!payable` on purpose — "0" and a third decimal are refused by the payability
  // rule, not by the provider's limits, so they must not paint the limits red.
  const outOfRange = Number.isFinite(amount) && !withinFiatLimits(amount, min, max)
  // Something typed that no reading turns into an amount: non-empty and still
  // NaN is refused out loud, never silently. A bare separator mid-typing is not
  // that case — the parse reads "." as "0." and it becomes 0.
  const invalidAmount = amountText.trim() !== '' && !Number.isFinite(amount)
  // The amount itself is payable. Which card is on screen (form, checkout, an
  // error) is decided separately: a retry button re-runs `submit` for the same
  // amount, so this must not fold the error states in.
  const canSubmit = !isStarting && !started && payable
  // Whichever bounds exist: a min-only config must still explain a red CTA.
  const limits = min !== undefined && max !== undefined
    ? t('buy.limits', 'Limits · {{min}}–{{max}} {{fiat}}', { min: fmt(min), max: fmt(max), fiat })
    : min !== undefined
      ? t('buy.limits.min', 'Limits · from {{min}} {{fiat}}', { min: fmt(min), fiat })
      : max !== undefined
        ? t('buy.limits.max', 'Limits · up to {{max}} {{fiat}}', { max: fmt(max), fiat })
        : null
  const presets = presetAmounts(fiat, min, max)
  const pickedPreset = presets.find(p => p === amount)
  const describeIds = [
    limits ? `${amountId}-limits` : null,
    invalidAmount ? `${amountId}-error` : null,
  ].filter(Boolean).join(' ')

  const submit = async () => {
    if (submitting.current || !canSubmit)
      return
    // Set before the first await: the tap that follows cannot see `isStarting`.
    submitting.current = true
    setFailed(false)
    let purchaseStarted = false
    try {
      const result = await startPurchase(fiat, amount)
      if (result.ok) {
        // The checkout URL carries the provider key: it is opened, never logged.
        // `openLink` only works inside a user interaction, and the network
        // round-trip above is no longer one, so `opened` is a real outcome:
        // nothing is reported as started until the checkout actually opens.
        const opened = openExternalLink(result.url)
        setCheckoutUrl(result.url)
        if (!opened) {
          hapticNotify('error')
          track('buy_failed', buyFailedProps('failed', provider, 'open'))
          setOpenFailed(true)
          return
        }
        purchaseStarted = true
        hapticNotify('success')
        track('buy_started', { fiat, provider })
        setStarted(true)
        return
      }
      if (result.reason === 'unavailable') {
        // A provider outage mid-purchase, not "your region has no cards".
        setProviderDown(true)
        return
      }
      if (result.reason === 'busy') {
        // The data layer already had a start in flight for this address: this tap
        // created nothing. Not an error to shout about, and never a second charge.
        return
      }
      hapticNotify('error')
      track('buy_failed', buyFailedProps(result.reason, provider))
      setFailed(true)
    }
    catch {
      // `startPurchase` resolves every outcome, so this only guards a future change:
      // the button must never be left stuck with nothing said.
      hapticNotify('error')
      track('buy_failed', buyFailedProps('failed', provider))
      setFailed(true)
    }
    finally {
      // A started purchase keeps the guard until "Change amount": the CTA is
      // gone, but a tap on a stale frame must still not open a second checkout.
      if (!purchaseStarted)
        submitting.current = false
    }
  }

  /**
   * Reopens the same checkout: a real gesture, so the link is allowed again (and
   * the only way a purchase is ever resumed). Nothing new is created here.
   */
  const openAgain = () => {
    if (!checkoutUrl)
      return
    hapticSelection()
    if (!openExternalLink(checkoutUrl)) {
      hapticNotify('error')
      setOpenFailed(true)
      return
    }
    hapticNotify('success')
    // The first open is the start of the purchase; a reopen is the same one.
    if (!started) {
      track('buy_started', { fiat, provider })
      setStarted(true)
    }
    setOpenFailed(false)
  }

  /**
   * The checkout exists and cannot be opened: the link itself still works.
   *
   * The toast reports what actually happened. `useCopyToClipboard().copy` resolves
   * to `Promise<void>` (it tries the async clipboard and falls back to
   * `copy-to-clipboard` inside a `catch`), so awaiting it can never tell a copy
   * that landed from one that did not — and a "copied" toast over a link that
   * never reached the clipboard is a dead end the user only finds out about in
   * their browser. `copyText` above keeps the same two paths but reports the
   * outcome, so "copied" is only ever said about a copy that succeeded.
   */
  const copyCheckout = async () => {
    if (!checkoutUrl)
      return
    const copied = await copyText(checkoutUrl)
    // Walt ref-17: an elevated 48 pt card, 24 pt glyph, left-aligned 15 pt sentence.
    const toastStyle = { width: 'calc(100vw - 32px)', maxWidth: 'none', minHeight: 48, borderRadius: 14, padding: 12, justifyContent: 'flex-start', textAlign: 'left' } as const
    if (!copied) {
      hapticNotify('error')
      // The card's own retry ("Open checkout again") and "Change amount" stay on
      // screen under this: the failure is never a dead end.
      toast(t('buy.openFailed.body', 'The checkout is ready. Copy the link and open it in your browser, or try again.'), {
        id: 'buy-checkout-copy-failed',
        icon: <TriangleAlert className="size-6 shrink-0" aria-hidden />,
        className: 'walt-toast',
        style: toastStyle,
      })
      return
    }
    hapticNotify('success')
    toast(t('buy.openFailed.copied', 'Checkout link copied.'), {
      id: 'buy-checkout-copied',
      icon: <Copy className="size-6 shrink-0" aria-hidden />,
      className: 'walt-toast',
      style: toastStyle,
    })
  }

  // Back to the form: the only way to ask for a second checkout.
  const changeAmount = () => {
    submitting.current = false
    setCheckoutUrl(null)
    setStarted(false)
    setOpenFailed(false)
    setFailed(false)
    setProviderDown(false)
    // Forgets the last attempt in the data layer too, so a `busy` latch or a
    // cached failure cannot colour the next, genuinely new purchase.
    resetPurchase?.()
  }

  /**
   * An outage is usually transient, and the `available` state carries no retry of
   * its own (only the non-available ones do in the reshape): drop the local
   * verdict and ask the config again when the union allows it. Either way the
   * form comes back, so the next attempt — the user's or a window-focus refetch
   * — decides what is true now instead of a stale 503.
   */
  const retryProvider = () => {
    setProviderDown(false)
    setFailed(false)
    retryOf(config)?.()
  }

  const facts = [
    { key: 'network', label: t('buy.info.network', 'Network'), value: t('buy.info.networkValue', 'Tron (TRC20)') },
    // The same runtime name the CTA uses: never a hardcoded provider on one row only.
    { key: 'provider', label: t('buy.info.provider', 'Provider'), value: provider || t('buy.info.providerValue', 'Guardarian') },
    { key: 'arrival', label: t('buy.info.arrival', 'Arrives in'), value: t('buy.info.arrivalValue', 'Usually a few minutes') },
    { key: 'verification', label: t('buy.info.verification', 'Verification'), value: t('buy.info.verificationValue', 'One-time, by the provider') },
  ]

  const notes = [
    t('buy.notes.provider', 'The provider sells the USDT. Gasless only opens the checkout.'),
    t('buy.notes.network', 'Only USDT on TRON (TRC-20) is delivered here.'),
    t('buy.notes.kyc', 'The provider may ask you to verify your identity once.'),
    t('buy.notes.finish', 'You\'ll finish the purchase on the provider\'s secure page.'),
  ]

  // Inside the amount card: the selected chip is the accent, the rest keep TGUI's own
  // elevated fill (which reads against section_bg), 44 pt tall like every other target.
  const chip = (selected: boolean) =>
    `!min-h-11 !rounded-full !px-4 outline-none transition-transform duration-100 focus-visible:ring-2 focus-visible:ring-ds-accent active:scale-95 ${selected ? '!bg-ds-accent !text-ds-on-accent' : '!text-ds-text'}`

  // A checkout exists from the moment the provider answers with a URL, whether or
  // not the link opened: from then on the form is gone and the only ways forward
  // are reopening that same URL or "Change amount" (which discards it). That is
  // what makes a second charge an explicit choice instead of a stray tap.
  const hasCheckout = checkoutUrl !== null
  const showCta = !hasCheckout && !providerDown

  return (
    <div className="rl-page flex w-full flex-col gap-5 [&>*]:shrink-0" data-testid="buy-usdt">
      <header className="relative flex flex-col items-center gap-4 pt-6 text-center">
        <span aria-hidden className="rl-ambient" />
        <BuyCoin badge />
        <div className="flex flex-col gap-2">
          <Title level="1" weight="1" Component="h1" className="text-ds-text">{t('buy.title', 'Buy USDT')}</Title>
          <Text Component="p" className="mx-auto max-w-80 text-ds-text-secondary">
            {t('buy.lead', 'Pay by card and get USDT on TRON. It arrives at this address.')}
          </Text>
        </div>
        {/* The one thing that loses money if it is got wrong, right under the title. */}
        <Subheadline level="1" Component="p" className="rl-warning">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span>{t('buy.warning', 'Only USDT on the TRON network (TRC-20) is delivered to this address. Other networks lose the funds.')}</span>
        </Subheadline>
      </header>

      {started && (
        <CheckoutCard
          title={t('buy.started.title', 'Checkout opened')}
          body={t('buy.started.body', 'Finish the payment on {{provider}}\'s secure page. Nothing is charged until you pay there.', { provider })}
          openLabel={t('buy.started.open', 'Open checkout again')}
          changeLabel={t('buy.started.change', 'Change amount')}
          onOpen={openAgain}
          onChange={changeAmount}
        />
      )}

      {/* A checkout exists but would not open: the card takes the form's place at the
          top, so the one way forward (reopen it, or copy the link) is not buried. */}
      {!started && openFailed && (
        <BuyErrorCard
          title={t('buy.openFailed.title', 'Couldn\'t open the checkout')}
          body={t('buy.openFailed.body', 'The checkout is ready. Copy the link and open it in your browser, or try again.')}
          retryLabel={t('buy.openFailed.retry', 'Open checkout again')}
          onRetry={openAgain}
          extra={(
            <>
              <Button mode="bezeled" size="l" stretched before={<Copy className="size-5" aria-hidden />} onClick={() => void copyCheckout()}>
                {t('buy.openFailed.copy', 'Copy link')}
              </Button>
              <Button mode="plain" size="l" stretched onClick={changeAmount}>
                {t('buy.started.change', 'Change amount')}
              </Button>
            </>
          )}
        />
      )}

      {/* The form is gone while a checkout exists: "Change amount" is what brings it back. */}
      {!hasCheckout && (
        /* Walt amount block: the label above, the number with its currency after it, then quick picks. */
        <section aria-label={t('buy.amount.label', 'You pay')} className="walt-card flex flex-col gap-3 p-4">
          <Caption level="1" Component="label" htmlFor={amountId} className="text-ds-text-secondary">
            {t('buy.amount.label', 'You pay')}
          </Caption>
          <div className="flex items-baseline gap-3">
            <AmountInput
              id={amountId}
              data-testid="buy-amount"
              className="rl-buy-amount"
              value={amountText}
              placeholder={t('buy.amount.placeholder', '0')}
              aria-invalid={invalidAmount || outOfRange || undefined}
              aria-describedby={describeIds || undefined}
              onChange={(event) => {
                const next = event.target.value
                // Anything up to a sane length is kept as typed: the parse reads
                // grouped text ("1 000,50") the old mask dropped without a word.
                if (next.length <= MAX_AMOUNT_CHARS)
                  setAmountText(next)
              }}
            />
            <Text weight="2" Component="span" className="shrink-0 text-ds-text-secondary">{fiat}</Text>
          </div>
          {presets.length > 0 && (
            <div role="group" aria-label={t('buy.presets.hint', 'Pick an amount')} className="flex flex-wrap gap-2">
              {presets.map(p => (
                <Chip
                  key={p}
                  Component="button"
                  type="button"
                  mode={pickedPreset === p ? 'mono' : 'elevated'}
                  aria-pressed={pickedPreset === p}
                  className={chip(pickedPreset === p)}
                  onClick={() => {
                    hapticSelection()
                    setAmountText(String(p))
                  }}
                >
                  <span className="tabular">{fmt(p)}</span>
                </Chip>
              ))}
            </div>
          )}
          {/* The provider's own bounds; in the danger colour the moment the amount leaves them. */}
          {limits && (
            <Caption
              id={`${amountId}-limits`}
              level="1"
              Component="p"
              aria-live="polite"
              className={outOfRange ? 'text-ds-danger' : 'text-ds-text-secondary'}
            >
              {limits}
            </Caption>
          )}
          {/* Typed text that no reading turns into an amount (a paste, a stray letter). */}
          {invalidAmount && (
            <Caption
              id={`${amountId}-error`}
              level="1"
              Component="p"
              aria-live="polite"
              className="text-ds-danger"
            >
              {t('buy.amount.invalid', 'Enter an amount like 500')}
            </Caption>
          )}
          {/* Fiat picker: only when the provider takes more than one. */}
          {fiats.length > 1 && (
            <div role="group" aria-label={t('buy.amount.label', 'You pay')} className="flex flex-wrap gap-2 border-t border-ds-separator pt-3">
              {fiats.map(code => (
                <Chip
                  key={code}
                  Component="button"
                  type="button"
                  mode={code === fiat ? 'mono' : 'elevated'}
                  aria-pressed={code === fiat}
                  className={chip(code === fiat)}
                  onClick={() => {
                    if (code === fiat)
                      return
                    hapticSelection()
                    setFiatChoice(code)
                  }}
                >
                  {code}
                </Chip>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Walt ref-16 info card: compact label / value rows, 15 pt. */}
      <Section>
        <div className="flex flex-col gap-3 px-4 py-3.5">
          {facts.map(f => (
            <div key={f.key} className="flex items-baseline justify-between gap-3">
              <Subheadline level="1" Component="span" className="text-ds-text-secondary">{f.label}</Subheadline>
              <Subheadline level="1" Component="span" className="text-right text-ds-text">{f.value}</Subheadline>
            </div>
          ))}
        </div>
      </Section>

      {/* Walt "Important to know": header outside, bullets in a card. */}
      <InsetSection className="walt-header-17 mt-1" header={t('buy.notes.title', 'Important to know')}>
        <div role="list" className="flex flex-col gap-3.5 py-3.5 pl-5 pr-4">
          {notes.map(note => (
            <div role="listitem" key={note} className="flex gap-3">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-ds-text-secondary" />
              <Subheadline level="1" Component="span" className="text-ds-text">{note}</Subheadline>
            </div>
          ))}
        </div>
      </InsetSection>

      {!hasCheckout && providerDown && (
        <BuyErrorCard
          tone="orange"
          title={t('buy.providerDown.title', 'The provider is temporarily unavailable')}
          body={t('buy.providerDown.body', 'Nothing was charged. Try again in a moment.')}
          retryLabel={t('buy.error.retry', 'Try again')}
          onRetry={retryProvider}
        />
      )}

      {!hasCheckout && !providerDown && failed && (
        <BuyErrorCard
          title={t('buy.error.title', 'Couldn\'t start the purchase')}
          body={t('buy.error.body', 'Nothing was charged. Try again, or get USDT another way.')}
          retryLabel={t('buy.error.retry', 'Try again')}
          onRetry={() => void submit()}
          busy={isStarting}
        />
      )}

      {showCta && (
        <div className="flex flex-col gap-2">
          <Button mode="filled" size="l" stretched disabled={!canSubmit || isStarting} data-testid="buy-cta" onClick={() => void submit()}>
            {isStarting
              ? t('buy.cta.loading', 'Opening…')
              : t('buy.cta', 'Continue to {{provider}}', { provider })}
          </Button>
          <Caption level="1" Component="p" className="px-1 text-center text-ds-text-secondary">
            {t('buy.disclaimer', 'You\'ll be redirected to the provider\'s checkout.')}
          </Caption>
        </div>
      )}
    </div>
  )
}
