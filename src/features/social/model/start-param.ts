// startapp payloads (allowed chars: A-Z a-z 0-9 _ -, max 512; see
// https://docs.telegram-mini-apps.com/platform/start-parameter).
//
// IMPORTANT: start_param travels in initData (sent to our backend on every API
// call) and in the Mini App URL query. Never put secrets (check keys) in it.
//
//   pay_<id>     open Send prefilled from payment request <id>
//   claim        open the Claim check screen (the key is pasted, never in the link)
//   tx_<txid>    a transaction the bot notified about (txid = 64 hex chars)
//   send, receive, exchange, rewards, activity, payroll, request, wallet
//                open that screen (bot menu / inline web_app buttons)
//   ref_<code>   referral, <code> passed to createUser as referrerId
//   <other>      legacy referral id (raw User.id), passed to createUser as referrerId

export const START_SCREENS = ['send', 'receive', 'exchange', 'rewards', 'activity', 'payroll', 'request', 'wallet'] as const
export type StartScreen = typeof START_SCREENS[number]

export type StartAction
  = | { type: 'pay', requestId: string }
    | { type: 'claim' }
    | { type: 'tx', txid: string }
    | { type: 'open', screen: StartScreen }
    | { type: 'referral', referrerId: string }

/** Telegram's start_param charset and length. */
export const START_PARAM_RE = /^[\w-]{1,512}$/
const PAY_RE = /^pay_([A-Za-z0-9]{10})$/
const TX_RE = /^tx_([0-9a-fA-F]{64})$/
const REF_RE = /^ref_([\w-]{1,64})$/

function isStartScreen(raw: string): raw is StartScreen {
  return (START_SCREENS as readonly string[]).includes(raw)
}

export function parseStartParam(raw: string | undefined | null): StartAction | null {
  if (!raw || !START_PARAM_RE.test(raw))
    return null
  const pay = PAY_RE.exec(raw)
  if (pay)
    return { type: 'pay', requestId: pay[1] }
  if (raw === 'claim')
    return { type: 'claim' }
  const tx = TX_RE.exec(raw)
  if (tx)
    return { type: 'tx', txid: tx[1].toLowerCase() }
  if (isStartScreen(raw))
    return { type: 'open', screen: raw }
  const ref = REF_RE.exec(raw)
  if (ref)
    return { type: 'referral', referrerId: ref[1] }
  // Payloads with a known prefix that do not match the exact format are ignored
  // rather than being sent to the backend as a bogus referrer id.
  if (raw.startsWith('pay_') || raw.startsWith('claim') || raw.startsWith('tx_') || raw.startsWith('ref_'))
    return null
  return { type: 'referral', referrerId: raw }
}

/** Referrer id for createUser; only referral payloads (ref_<code> or a legacy raw id) count. */
export function referrerIdFromStartParam(raw: string | undefined | null): string | undefined {
  const action = parseStartParam(raw)
  return action?.type === 'referral' ? action.referrerId : undefined
}

/**
 * sessionStorage value marking a start action as handled. Keyed on the launch
 * too: Telegram Web keeps sessionStorage across launches, and a second tap on
 * the same bot button must run the action again. A reload of the same launch
 * keeps the same initData, so it is not run twice.
 */
export function startActionHandledKey(raw: string, launchId: string): string {
  return `${raw}@${launchId}`
}
