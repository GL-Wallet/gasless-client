import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { SheetHeader, SheetOverlay } from '@/shared/ui/sheet'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Avatar, Button, Cell, Chip, Modal, Subheadline, Text } from '@telegram-apps/telegram-ui'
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
        mode="outline"
        data-send-asset
        onClick={present}
        aria-haspopup="dialog"
        aria-label={t('send.tokenPicker.label', { defaultValue: 'Token: {{token}}. Change', token: s.token })}
        before={<Avatar size={24} src={TOKENS[s.token].icon} alt="" />}
        after={<ChevronDown className="size-4 text-ds-text-secondary" strokeWidth={2.2} aria-hidden />}
        className="!min-h-11 !rounded-full !bg-transparent !px-3 active:opacity-70"
      >
        {t('send.assetChip', { defaultValue: 'Send {{token}}', token: s.token })}
      </Chip>

      <Modal
        className="!bg-ds-bg"
        open={open}
        onOpenChange={o => (o ? setOpen(true) : dismiss())}
        overlayComponent={<SheetOverlay />}
        header={<SheetHeader title={t('send.tokenPicker.title', 'Select asset')} closeLabel={t('send.close', 'Close')} />}
      >
        <div className="flex flex-col gap-1.5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1" role="radiogroup" aria-label={t('send.tokenPicker.title', 'Select asset')}>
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
                className={cn(
                  'w-full !rounded-2xl !bg-ds-surface text-left ring-inset transition-shadow duration-150',
                  selected ? 'ring-2 ring-ds-accent' : 'ring-0',
                )}
                before={<Avatar size={40} src={TOKENS[tk].icon} alt="" />}
                after={(
                  <span className="tabular flex flex-col items-end">
                    <Text className="text-ds-text">{usd ?? '—'}</Text>
                    <Subheadline level="1" className="text-ds-text-secondary">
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
                {t(`send.tokenPicker.name.${tk}`, tk === 'USDT' ? 'Tether USD' : 'TRON')}
              </Cell>
            )
          })}
          <Button
            mode="filled"
            size="l"
            stretched
            className="!mt-4 !rounded-full"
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
