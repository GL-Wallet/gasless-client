import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { hapticSelection } from '@/shared/lib/telegram'
import { formatUsd, TOKENS } from '@/widgets/wallet-home'
import { Cell, Modal, Section } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { Check, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const CHOICES = ['USDT', 'TRX'] as const

/**
 * Asset pill under the amount ("USDT ▾") that opens a sheet with both tokens
 * and their balances (Walt ref-08 "Transfer Gram ▾" + ref-09 select asset).
 */
export function TokenPicker({ s }: { s: SendTransfer }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const lng = i18n.language

  return (
    <>
      <button
        type="button"
        onClick={() => {
          hapticSelection()
          setOpen(true)
        }}
        aria-haspopup="dialog"
        aria-label={t('send.tokenPicker.label', { defaultValue: 'Token: {{token}}. Change', token: s.token })}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ds-fill py-1 pl-1.5 pr-3 text-subhead font-medium text-ds-text outline-none active:opacity-70 focus-visible:ring-2 focus-visible:ring-ds-accent"
      >
        <img src={TOKENS[s.token].icon} alt="" className="size-7 rounded-full" />
        {s.token}
        <ChevronDown className="size-4 text-ds-text-secondary" aria-hidden />
      </button>

      <Modal className="!bg-ds-bg" open={open} onOpenChange={setOpen} header={<Modal.Header />}>
        <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-1 [&>section]:!m-0">
          <Drawer.Title className="m-0 text-center text-headline text-ds-text">
            {t('send.tokenPicker.title', 'Choose a token')}
          </Drawer.Title>
          <Section>
            {CHOICES.map((tk) => {
              const balance = s.wallet.balances[tk] ?? 0
              const usd = tk === 'USDT'
                ? (s.usdPrice !== undefined ? formatUsd(balance * s.usdPrice, lng) : undefined)
                : (s.usdPerTrx !== undefined ? formatUsd(balance * s.usdPerTrx, lng) : undefined)
              return (
                <Cell
                  key={tk}
                  Component="button"
                  type="button"
                  className="w-full text-left"
                  aria-pressed={s.token === tk}
                  before={<img src={TOKENS[tk].icon} alt="" className="size-10 rounded-full" />}
                  subtitle={t(`send.tokenPicker.${tk}`, tk === 'USDT' ? 'Tether · TRC-20' : 'TRON')}
                  after={(
                    <span className="flex items-center gap-3">
                      <span className="tabular flex flex-col items-end">
                        <span className="text-body text-ds-text">
                          {new Intl.NumberFormat(lng, { maximumFractionDigits: 6 }).format(balance)}
                        </span>
                        {usd && <span className="text-subhead text-ds-text-secondary">{`≈ ${usd}`}</span>}
                      </span>
                      <Check className={s.token === tk ? 'size-5 text-ds-link' : 'invisible size-5'} aria-hidden />
                    </span>
                  )}
                  onClick={() => {
                    if (tk !== s.token) {
                      hapticSelection()
                      s.setToken(tk)
                    }
                    setOpen(false)
                  }}
                >
                  {tk}
                </Cell>
              )
            })}
          </Section>
        </div>
      </Modal>
    </>
  )
}
