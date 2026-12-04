// startapp payloads (allowed chars: A-Z a-z 0-9 _ -, max 512; see
// https://docs.telegram-mini-apps.com/platform/start-parameter).
//
// IMPORTANT: start_param travels in initData (sent to our backend on every API
// call) and in the Mini App URL query. Never put secrets (check keys) in it.
//
//   pay_<id>   open Send prefilled from payment request <id>
//   claim      open the Claim check screen (the key is pasted, never in the link)
//   <other>    legacy referral id (raw User.id), passed to createUser as referrerId

export type StartAction =
  | { type: 'pay', requestId: string }
  | { type: 'claim' }
  | { type: 'referral', referrerId: string }

const PAY_RE = /^pay_([A-Za-z0-9]{10})$/

export function parseStartParam(raw: string | undefined | null): StartAction | null {
  if (!raw || !/^[\w-]{1,512}$/.test(raw))
    return null
  const pay = PAY_RE.exec(raw)
  if (pay)
    return { type: 'pay', requestId: pay[1] }
  if (raw === 'claim')
    return { type: 'claim' }
  // Social payloads that do not match the exact format are ignored rather than
  // being sent to the backend as a bogus referrer id.
  if (raw.startsWith('pay_') || raw.startsWith('claim'))
    return null
  return { type: 'referral', referrerId: raw }
}

/** Referrer id for createUser; only legacy referral payloads count. */
export function referrerIdFromStartParam(raw: string | undefined | null): string | undefined {
  const action = parseStartParam(raw)
  return action?.type === 'referral' ? action.referrerId : undefined
}
