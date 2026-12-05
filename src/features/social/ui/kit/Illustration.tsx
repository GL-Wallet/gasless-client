import type { StickerName } from '@/shared/ui/illustrations'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'

/** Social slots (spec 016) and the sticker each one shows (spec 011, approved set). */
const SLOT: Record<IllustrationName, StickerName> = {
  'request': STICKER_FOR.requestCreate,
  'request-incoming': STICKER_FOR.requestReceived,
  'receipt': STICKER_FOR.requestPaid,
  'check': STICKER_FOR.checkCreate,
  'check-claim': STICKER_FOR.checkClaimed,
  'username': STICKER_FOR.inviteFriends,
}

export type IllustrationName
  = | 'request' // payment request
    | 'request-incoming' // someone asks you to pay
    | 'receipt' // receipt card
    | 'check' // a check / gift link
    | 'check-claim' // opening a check
    | 'username' // @ handle card

export function Illustration({ name, size = 96, className }: { name: IllustrationName, size?: 64 | 72 | 80 | 88 | 96, className?: string }) {
  return <Sticker name={SLOT[name]} size={size} className={className} />
}
