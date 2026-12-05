/**
 * Product analytics facade (PostHog). See openspec/specs/send-flow/spec.md.
 *
 * - Disabled (every call is a no-op, posthog-js is never downloaded) unless VITE_POSTHOG_KEY is set.
 * - posthog-js is loaded with a dynamic import after first render; calls made before it loads are queued.
 * - Privacy: no autocapture, URLs are stripped of query/hash (Telegram initData lives in the hash),
 *   long ids in paths are replaced, and props that look like addresses/keys/seed/PIN are dropped.
 * - Session replay is off unless VITE_POSTHOG_REPLAY=1; when on, all text and inputs are masked,
 *   elements with class `ph-no-capture` or attribute `data-ph-mask` are blocked entirely,
 *   and recording is paused on sensitive routes (see setRecordingAllowed).
 */
import type { PostHog, PostHogConfig } from 'posthog-js'
import { scrubText } from '@/shared/lib/pii'

export type AnalyticsEvent
  = | 'onboarding_viewed'
    | 'wallet_created'
    | 'wallet_imported'
    | 'seed_backup_confirmed'
    | 'setup_checklist_viewed'
    | 'receive_viewed'
    | 'receive_method_chosen'
    | 'deposit_detected'
    | 'transfer_started'
    | 'transfer_succeeded'
    | 'transfer_failed'
    | 'transfer_outcome_unknown'
    | 'exchange_started'
    | 'exchange_succeeded'
    | 'exchange_failed'
    | 'notifications_prompt_shown'
    | 'notifications_enabled'
    | 'app_start_failed'
    | 'app_start_retry'
  // Unhandled error or promise rejection. Props: kind, name, code. Never the message text.
    | 'app_error'
  // Spec 007: own wallet. Props: wallet_type, entry, runtime, code. Never the address.
    | 'wallet_connect_start'
    | 'wallet_connected'
    | 'wallet_connect_failed'
    | 'wallet_disconnected'
    | 'sign_requested'
    | 'sign_refused'
  // Spec 015: wallet switcher. Props: wallet_type, count. Never the address or name.
    | 'wallet_switched'
    | 'wallet_renamed'
    | 'wallet_reordered'
    | 'wallet_removed'
    | 'wallet_remove_undone'
  // Spec 018: buy USDT with a card. Props: fiat, provider, reason (BuyEventProps).
  // Never the amount, never the address: the props type forbids both.
    | 'buy_started'
    | 'buy_failed'

/**
 * Props of `buy_started` / `buy_failed`. There is no `amount` and no address
 * field on purpose: a purchase sum and a wallet address are not analytics data,
 * so the type forbids both at the call site (excess property check).
 * `fiat` is the currency code ("UAH"), `provider` the on-ramp name, `reason`
 * the error class ("unavailable", "validation", "network"), never a message.
 */
export interface BuyEventProps {
  fiat?: string
  provider?: string
  reason?: string
}

/**
 * Events whose props are a fixed shape. A key here replaces the free-form
 * `Record<string, unknown>`, so an object literal with any other key (an
 * `amount`, an address) does not compile.
 */
export interface AnalyticsEventProps {
  buy_started: BuyEventProps
  buy_failed: BuyEventProps
}

/** Props accepted by an event: its declared shape, or free-form (scrubbed) props. */
export type AnalyticsProps<E extends AnalyticsEvent>
  = E extends keyof AnalyticsEventProps ? AnalyticsEventProps[E] : Record<string, unknown>

const KEY = (import.meta.env.VITE_POSTHOG_KEY as string | undefined)?.trim()
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined)?.trim() || 'https://eu.i.posthog.com'
const REPLAY = import.meta.env.VITE_POSTHOG_REPLAY === '1'
const MAX_QUEUE = 100

type Job = (ph: PostHog) => void

let state: 'off' | 'loading' | 'ready' | 'failed' = 'off'
let client: PostHog | null = null
const queue: Job[] = []

function run(job: Job): void {
  if (state === 'ready' && client) {
    try {
      job(client)
    }
    catch {
      // analytics must never break the app
    }
    return
  }
  if (state === 'loading' && queue.length < MAX_QUEUE)
    queue.push(job)
}

/** Keeps origin + path only; replaces long ids (tx hashes, addresses, slugs) in the path. */
export function scrubUrl(value: unknown): unknown {
  if (typeof value !== 'string' || !value)
    return value
  try {
    const url = new URL(value, window.location.origin)
    const path = url.pathname
      .split('/')
      .map(segment => (segment.length >= 16 ? ':id' : segment))
      .join('/')
    return `${url.origin}${path}`
  }
  catch {
    return undefined
  }
}

// Every URL-ish prop posthog-js sets (incl. the session-entry ones it derives from window.location).
const URL_PROPS = [
  '$current_url',
  '$referrer',
  '$initial_current_url',
  '$initial_referrer',
  '$pathname',
  '$initial_pathname',
  '$prev_pageview_pathname',
  '$session_entry_url',
  '$session_entry_referrer',
  '$session_entry_host',
  '$session_entry_pathname',
]
/** Any other key that names a URL, referrer or path (e.g. `$session_entry_*`, `$initial_*`). */
const URL_LIKE_KEY = /(?:url|referrer|pathname)$/i
/** Telegram initData marker. A value carrying it is a login token and must never leave the device. */
const INIT_DATA = /tgWebAppData|tgWebAppStartParam|[?#&]hash=|auth_date=/i
const DENY_KEY = /address|seed|mnemonic|private|secret|passcode|password|^pin$|signature|init_?data|balance/i
/**
 * A sum of money, whatever the key calls it: `amount`, `fiat_amount`,
 * `fromAmount`, `amountText`, `totalAmountUsd`. The exact `^amount$` this
 * replaces let every other spelling through, and an anchored suffix match would
 * still miss `fromAmount` and `amountText`, so the word itself is denied. No
 * legitimate prop names an amount: a purchase sum is not analytics data.
 */
const AMOUNT_KEY = /amount/i
const TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/
const HEX_ID = /^(?:0x)?[0-9a-f]{40,}$/i

/** Props of an event after scrubbing: no address, key, seed, PIN, initData or amount. Exported for tests. */
export function scrubProps(props?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!props)
    return props
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (DENY_KEY.test(key) || AMOUNT_KEY.test(key))
      continue
    if (typeof value === 'string' && (TRON_ADDRESS.test(value) || HEX_ID.test(value)))
      continue
    // A seed phrase, key or initData inside free text never leaves the device.
    out[key] = typeof value === 'string' ? scrubText(value) : value
  }
  return out
}

function scrubUrlProps(props?: Record<string, unknown>): void {
  if (!props)
    return
  for (const key of Object.keys(props)) {
    const value = props[key]
    if (URL_PROPS.includes(key) || URL_LIKE_KEY.test(key)) {
      const url = scrubUrl(value)
      props[key] = key.endsWith('pathname') && typeof url === 'string' ? url.replace(/^https?:\/\/[^/]+/, '') : url
    }
    // Defense in depth: drop any string that still carries initData, whatever the key.
    if (typeof props[key] === 'string' && INIT_DATA.test(props[key] as string))
      delete props[key]
  }
}

/** API hosts that get X-POSTHOG-SESSION-ID / X-POSTHOG-DISTINCT-ID so backend events join the session. */
function apiHosts(): string[] {
  const base = import.meta.env.VITE_API_BASE_URL as string | undefined
  try {
    return [new URL(base || window.location.origin, window.location.origin).hostname]
  }
  catch {
    return []
  }
}

export function isAnalyticsEnabled(): boolean {
  return Boolean(KEY)
}

/** Call once at startup. No-op without VITE_POSTHOG_KEY. */
export function initAnalytics(): void {
  if (state !== 'off' || !KEY || typeof window === 'undefined')
    return
  state = 'loading'

  const config: Partial<PostHogConfig> = {
    api_host: HOST,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
    respect_dnt: true,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    enable_heatmaps: false,
    disable_surveys: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
    // Strips the hash (where Telegram puts #tgWebAppData=…) from $current_url and the $session_entry_* props.
    // Only affects what is sent; window.location.hash itself is untouched (the Telegram SDK reads it).
    disable_capture_url_hashes: true,
    tracing_headers: apiHosts(),
    // Recording is started by setRecordingAllowed() only on non-sensitive routes.
    disable_session_recording: true,
    session_recording: {
      maskAllInputs: true,
      maskInputOptions: { password: true },
      maskTextSelector: '*',
      blockSelector: '[data-ph-mask]',
      recordHeaders: false,
      recordBody: false,
      // posthog-js also runs the replay Meta event's page href through this fn, so it scrubs both
      // network URLs and the page-load URL (which would otherwise include #tgWebAppData=…).
      maskCapturedNetworkRequestFn: request => ({ ...request, name: scrubUrl(request.name) as string }),
    },
    before_send: (event) => {
      if (!event)
        return event
      scrubUrlProps(event.properties)
      scrubUrlProps(event.$set)
      scrubUrlProps(event.$set_once)
      return event
    },
    loaded: (ph) => {
      ph.register({ platform: 'tma' })
      if (ph.has_opted_out_capturing())
        ph.set_config({ tracing_headers: [] })
    },
  }

  import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(KEY, config)
      client = posthog
      state = 'ready'
      for (const job of queue.splice(0))
        run(job)
    })
    .catch(() => {
      state = 'failed'
      queue.length = 0
    })
}

export function track<E extends AnalyticsEvent>(event: E, props?: AnalyticsProps<E>): void {
  const safe = scrubProps(props as Record<string, unknown> | undefined)
  run(ph => ph.capture(event, safe))
}

export function trackPageview(): void {
  run(ph => ph.capture('$pageview'))
}

/**
 * distinctId must be the backend user id (same id the backend uses with posthog-node).
 * Never an address, seed, key or PIN.
 */
export function identifyUser(distinctId: string, personProps?: Record<string, unknown>): void {
  const safe = scrubProps(personProps)
  // Called on every launch: cheap when already identified, and restores identity if storage was lost.
  run(ph => ph.identify(distinctId, safe))
}

/** Super properties sent with every event (e.g. telegram_platform). */
export function setAnalyticsContext(props: Record<string, unknown>): void {
  const safe = scrubProps(props)
  if (safe)
    run(ph => ph.register(safe))
}

/** Call on logout / wallet wipe so the next user is not merged with the previous one. */
export function resetAnalytics(): void {
  run(ph => ph.reset())
}

/** Starts replay only if VITE_POSTHOG_REPLAY=1 and the current screen is not sensitive. */
export function setRecordingAllowed(allowed: boolean): void {
  if (!REPLAY)
    return
  run((ph) => {
    if (allowed && !ph.has_opted_out_capturing()) {
      if (!ph.sessionRecordingStarted())
        ph.startSessionRecording()
    }
    else if (ph.sessionRecordingStarted()) {
      ph.stopSessionRecording()
    }
  })
}

/** User-level opt-out (persisted by PostHog in localStorage). Also stops tracing headers and replay. */
export function setAnalyticsOptOut(optOut: boolean): void {
  run((ph) => {
    if (optOut) {
      ph.stopSessionRecording()
      ph.opt_out_capturing()
      ph.set_config({ tracing_headers: [] })
    }
    else {
      ph.opt_in_capturing()
      ph.set_config({ tracing_headers: apiHosts() })
    }
  })
}
