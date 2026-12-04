import type { AmountIssue, RecipientIssue } from '@/features/wallet-actions/transfer'
import type { TFunction } from 'i18next'
import { formatFee, unitsToAmount } from '@/features/wallet-actions/transfer'
import { receivePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'

export interface IssueMessage {
  text: string
  /** neutral: the next step ("Enter an amount"); danger: a problem with a fix. */
  tone: 'neutral' | 'danger'
  /** The typed number itself is the problem (shown red); false when only the TRX fee is short. */
  amountAtFault?: boolean
  fix?: { label: string, onClick: () => void }
}

/**
 * Exchange deep link with the USDT -> TRX preset (the only direction today).
 * `trx` is the TRX still missing, a hint for the Exchange screen (contract in
 * docs/specs/013-ui-send.md; the Exchange screen may ignore it).
 */
export function getTrxPath(missingTrx?: number): string {
  const params = new URLSearchParams({ from: 'USDT', to: 'TRX', source: 'send' })
  if (missingTrx && missingTrx > 0)
    params.set('trx', String(Math.ceil(missingTrx * 100) / 100))
  return `${ROUTES.WALLET_EXCHANGE}?${params.toString()}`
}

export function amountIssueMessage(issue: AmountIssue, t: TFunction, onMax: () => void): IssueMessage {
  switch (issue.kind) {
    case 'empty':
      return { text: t('send.issue.enterAmount', 'Enter an amount'), tone: 'neutral' }
    case 'insufficient':
      return issue.token === 'TRX'
        ? {
            text: t('send.issue.notEnough', { defaultValue: 'Not enough {{token}}', token: 'TRX' }),
            tone: 'danger',
            amountAtFault: true,
            fix: { label: t('send.fix.getTrx', 'Get TRX'), onClick: () => navigateForward(getTrxPath()) },
          }
        : {
            text: t('send.issue.notEnough', { defaultValue: 'Not enough {{token}}', token: issue.token }),
            tone: 'danger',
            amountAtFault: true,
            fix: {
              label: t('send.fix.receive', { defaultValue: 'Receive {{token}}', token: issue.token }),
              onClick: () => navigateForward(receivePath('home', { token: 'USDT' })),
            },
          }
    case 'keepTrxForFee':
      return {
        text: t('send.issue.keepTrx', { defaultValue: 'Leave {{fee}} TRX for the network fee', fee: formatFee(issue.reserveUnits / 1e6) }),
        tone: 'danger',
        amountAtFault: true,
        fix: issue.maxUnits > 0
          ? { label: t('send.fix.sendMax', { defaultValue: 'Send {{amount}} TRX', amount: unitsToAmount(issue.maxUnits) }), onClick: onMax }
          : { label: t('send.fix.getTrx', 'Get TRX'), onClick: () => navigateForward(getTrxPath()) },
      }
    case 'noTrxForFee':
      return {
        text: t('send.issue.noTrxForFee', {
          defaultValue: 'Need {{fee}} TRX for the fee (you have {{have}} TRX)',
          fee: formatFee(issue.needUnits / 1e6),
          have: formatFee(issue.haveUnits / 1e6),
        }),
        tone: 'danger',
        fix: {
          label: t('send.fix.getTrx', 'Get TRX'),
          onClick: () => navigateForward(getTrxPath((issue.needUnits - issue.haveUnits) / 1e6)),
        },
      }
  }
}

export function recipientIssueMessage(issue: RecipientIssue, t: TFunction, input = ''): IssueMessage | undefined {
  switch (issue) {
    case 'format':
      if (input.startsWith('T') && input.length < 34)
        return { text: t('send.issue.tooShort', { defaultValue: 'Too short: {{count}} of 34 characters', count: input.length }), tone: 'danger' }
      if (input.startsWith('T') && input.length > 34)
        return { text: t('send.issue.tooLong', { defaultValue: 'Too long: {{count}} of 34 characters', count: input.length }), tone: 'danger' }
      return { text: t('send.issue.format', 'A TRON address starts with T and has 34 characters.'), tone: 'danger' }
    case 'checksum':
      return { text: t('send.issue.checksum', 'This address has a typo. Copy it again from the source.'), tone: 'danger' }
    case 'own':
      return { text: t('send.issue.own', 'This is your own address.'), tone: 'danger' }
    default:
      return undefined
  }
}
