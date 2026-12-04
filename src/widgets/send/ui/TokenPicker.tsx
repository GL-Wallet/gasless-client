import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { SheetHeader, SheetOverlay } from '@/shared/ui/sheet'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Avatar, Button, Cell, Chip, Headline, Modal, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const CHOICES = ['USDT', 'TRX'] as const
type Choice = typeof CHOICES[number]

/** The keypad leaves first (150 ms), then the sheet comes up (Walt ref-09). */
const KEYPAD_LEAVE_MS = 150

/**
 * One centred outline chip under the amount ("Send USDT ▾", Walt "Transfer Gram ▾")
 * that opens the Select asset sheet: one card per token with its balance and
 * value, the chosen one outlined, and Confirm.
 */
export function TokenPicker({ s, onBeforeOpen, onAfterClose }: { s: SendTransfer, onBeforeOpen?: () => void, onAfterClose?: () => void }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<Choice>(s.token)
  const lng = i18n.language
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])

  const present = () => {
    hapticSelection()
    setPicked(s.token)
    onBeforeOpen?.()
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(true), onBeforeOpen ? KEYPAD_LEAVE_MS : 0)
  }
  const dismiss = () => {
    setOpen(false)
    clearTimeout(timer.current)
    // The keypad comes back as the sheet leaves.
    timer.current = setTimeout(() => onAfterClose?.(), 120)
  }

  return (
    <>
      <Chip
        Component="button"
        type="button"
        mode="mono"
        data-send-asset
        onClick={present}
        aria-haspopup="dialog"
        aria-label={t('send.tokenPicker.label', { defaultValue: 'Token: {{token}}. Change', token: s.token })}
        before={<Avatar size={20} src={TOKENS[s.token].icon} alt="" />}
        after={<ChevronDown className="size-3.5 text-ds-text-secondary" strokeWidth={2.4} aria-hidden />}
        // Walt's quiet pill: 30 pt tall, faint fill, 20 pt icon, 15 pt regular label.
        // The ::after strip keeps a 44 pt hit area around the 30 pt pill.
        className="relative !h-[30px] !gap-1.5 !rounded-full !bg-ds-fill !py-0 !pl-1.5 !pr-2.5 after:absolute after:inset-x-0 after:-inset-y-[7px] after:content-[''] active:opacity-70 [&>div:first-child]:!mr-0"
      >
        <Subheadline level="2" weight="3" Component="span" className="text-ds-text">
          {t('send.assetChip', { defaultValue: 'Send {{token}}', token: s.token })}
        </Subheadline>
      </Chip>

      <Modal
        className="!bg-ds-bg"
        open={open}
        onOpenChange={o => (o ? setOpen(true) : dismiss())}
        overlayComponent={<SheetOverlay />}
        header={<SheetHeader title={t('send.tokenPicker.title', 'Select asset')} closeLabel={t('send.close', 'Close')} />}
      >
        <div className="flex flex-col gap-2 px-4 pb-[calc(var(--ds-safe-bottom)+12px)]" role="radiogroup" aria-label={t('send.tokenPicker.title', 'Select asset')}>
          {CHOICES.map((tk) => {
            const balance = s.wallet.balances[tk] ?? 0
            const price = tk === 'USDT' ? s.usdPrice : s.usdPerTrx
            const usd = price !== undefined ? formatUsd(balance * price, lng) : undefined
            const selected = picked === tk
            return (
              <Cell
                key={tk}
                Component="button"
                type="button"
                role="radio"
                aria-checked={selected}
                // Walt card: 60 pt (8 pt + two 22/20 pt lines + 8 pt), radius 16, one fill for
                // every card; only the 2 pt inset accent ring marks the chosen one.
                className={cn(
                  'w-full !min-h-[60px] !rounded-2xl !bg-ds-surface !px-4 !py-2 text-left ring-inset transition-shadow duration-150 [&>div:nth-child(2)]:!py-0',
                  selected ? 'ring-2 ring-ds-accent' : 'ring-0',
                )}
                before={<Avatar size={40} src={TOKENS[tk].icon} alt="" />}
                subtitle={t(`send.tokenPicker.name.${tk}`, tk === 'USDT' ? 'Tether USD' : 'TRON')}
                after={(
                  <span className="tabular flex flex-col items-end gap-0.5">
                    <Text className="text-ds-text">{usd ?? '—'}</Text>
                    <Subheadline level="2" className="text-ds-text-secondary">
                      {`${new Intl.NumberFormat(lng, { maximumFractionDigits: 6 }).format(balance)} ${tk}`}
                    </Subheadline>
                  </span>
                )}
                onClick={() => {
                  if (tk !== picked)
                    hapticSelection()
                  setPicked(tk)
                }}
              >
                <Headline weight="2" Component="span">{tk}</Headline>
              </Cell>
            )
          })}
          <Button
            mode="filled"
            size="l"
            stretched
            className="!mt-3 !rounded-full"
            onClick={() => {
              if (picked !== s.token)
                s.setToken(picked)
              dismiss()
            }}
          >
            {t('send.tokenPicker.confirm', 'Confirm')}
          </Button>
        </div>
      </Modal>
    </>
  )
}
