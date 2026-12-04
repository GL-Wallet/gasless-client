import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { useReducedMotion } from '@/shared/lib/motion'
import { hapticSelection } from '@/shared/lib/telegram'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Avatar, Cell, Chip, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { Check, ChevronDown } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const CHOICES = ['USDT', 'TRX'] as const
type Choice = typeof CHOICES[number]

/** The keypad leaves first (150 ms), then the sheet comes up (Walt ref-09). */
const KEYPAD_LEAVE_MS = 150

/**
 * The asset chip under the amount ("USDT ⌄" with the token icon) and the Select
 * asset sheet (Walt ref-09): the shared FloatingSheet (centred title, glass close),
 * one grouped inset Section of token Cells (icon, name, network; value over
 * balance on the right), a trailing accent check on the chosen one. Tapping a
 * row picks it and closes the sheet: no Confirm.
 */
export function TokenPicker({ s, onBeforeOpen, onAfterClose, onPick }: {
  s: SendTransfer
  onBeforeOpen?: () => void
  onAfterClose?: () => void
  /** Apply the new token (default `s.setToken`); the amount screen rolls the number. */
  onPick?: (token: Choice) => void
}) {
  const { t, i18n } = useTranslation()
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const lng = i18n.language
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])

  const present = () => {
    hapticSelection()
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
  const pick = (tk: Choice) => {
    hapticSelection()
    if (tk !== s.token)
      (onPick ?? s.setToken)(tk)
    dismiss()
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
        before={(
          <span className="relative block size-5">
            <AnimatePresence initial={false}>
              <m.span
                key={s.token}
                className="absolute inset-0"
                initial={reduced ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: reduced ? 0 : 0.18 }}
              >
                <Avatar size={20} src={TOKENS[s.token].icon} alt="" />
              </m.span>
            </AnimatePresence>
          </span>
        )}
        after={<ChevronDown className="size-3.5 text-ds-text-secondary" strokeWidth={2.4} aria-hidden />}
        // Compact thin-glass pill (GLASS A, chips over content): 30 pt tall, 20 pt icon, 15 pt label.
        // The ::after strip keeps a 44 pt hit area around the 30 pt pill.
        className="relative !h-[30px] !gap-1.5 glass--thin !rounded-pill !py-0 !pl-1.5 !pr-2.5 after:absolute after:inset-x-0 after:-inset-y-[7px] after:content-[''] active:opacity-70 [&>div:first-child]:!mr-0"
      >
        <Subheadline level="1" weight="2" Component="span" className="text-ds-text">{s.token}</Subheadline>
      </Chip>

      <FloatingSheet
        open={open}
        onOpenChange={o => (o ? setOpen(true) : dismiss())}
        title={t('send.tokenPicker.title', 'Select asset')}
        closeLabel={t('send.close', 'Close')}
      >
        <div className="px-4 pb-[calc(var(--ds-safe-bottom)+16px)]" data-testid="asset-sheet">
          <Section className="walt-hairlines overflow-hidden !rounded-card [&>section]:!m-0" role="radiogroup" aria-label={t('send.tokenPicker.title', 'Select asset')}>
            {CHOICES.map((tk) => {
              const balance = s.wallet.balances[tk] ?? 0
              const price = tk === 'USDT' ? s.usdPrice : s.usdPerTrx
              const usd = price !== undefined ? formatUsd(balance * price, lng) : undefined
              const selected = s.token === tk
              return (
                <Cell
                  key={tk}
                  Component="button"
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className="w-full text-left [&_.tgui-cell-subtitle]:whitespace-nowrap"
                  before={<Avatar size={40} src={TOKENS[tk].icon} alt="" />}
                  subtitle={tk === 'USDT' ? `${t('send.tokenPicker.name.USDT', 'Tether USD')} · TRC-20` : t('send.tokenPicker.name.TRX', 'TRON')}
                  after={(
                    <span className="flex items-center gap-3">
                      <span className="tabular flex shrink-0 flex-col items-end whitespace-nowrap">
                        <span className="text-[17px] leading-[22px] text-ds-text">{usd ?? '—'}</span>
                        <span className="text-[13px] leading-[18px] text-ds-text-secondary">
                          {`${new Intl.NumberFormat(lng, { maximumFractionDigits: 6 }).format(balance)} ${tk}`}
                        </span>
                      </span>
                      <Check aria-hidden className={selected ? 'size-5 text-ds-accent' : 'invisible size-5'} strokeWidth={2.6} />
                    </span>
                  )}
                  onClick={() => pick(tk)}
                >
                  <span className="text-[17px] font-semibold text-ds-text">{tk}</span>
                </Cell>
              )
            })}
          </Section>
        </div>
      </FloatingSheet>
    </>
  )
}
