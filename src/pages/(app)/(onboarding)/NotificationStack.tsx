import { useQuery } from '@tanstack/react-query'
import { Caption, Subheadline } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/kernel/api'
import { EASE_EXIT, ONBOARDING } from '@/shared/lib/motion'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { feePerTransfer, useFeeRange } from '@/widgets/wallet-home/blocks'

/** The logo's own box (index.html `.glb-l`). */
const LOGO_BOX = '60 120 256 134'
/** One message stays in front this long. */
const STEP_MS = 2600
/** Front card height (pt); the stack reserves it plus 24 for the two cards behind. */
export const NOTE_H = 88

const NOTES = ['sent', 'received', 'reward', 'payroll', 'backup'] as const
type Note = typeof NOTES[number]

const DEFAULTS: Record<Note, { title: string, body: string }> = {
  sent: { title: '💸 Sent 250 USDT to @anna', body: 'Fee {{fee}}' },
  received: { title: '✅ +500 USDT received', body: 'From @max' },
  reward: { title: '🎁 +2.1 TRX invite reward', body: 'Your friend sent USDT' },
  payroll: { title: '📋 Payroll sent', body: '12 people, one tap' },
  backup: { title: '🔐 Wallet backed up', body: 'Only you hold the keys' },
}

/** Per-transfer Gasless fee in USD to an active wallet, from /fees/range and the TRX price; else "≈ $1". */
function useFeeLabel() {
  const { data: range } = useFeeRange()
  const { data: info } = useQuery({ queryKey: ['exchange-info'], queryFn: api.exchangeInfo, staleTime: 60_000, retry: 1 })
  if (!range || !info?.rate)
    return '≈ $1'
  return `$${(feePerTransfer(range) / info.rate).toFixed(2)}`
}

/** Depth: the front card full size; each one behind 8 pt lower, 5% smaller and dimmer. */
const DEPTH = [
  { y: 0, scale: 1, dim: 0 },
  { y: 8, scale: 0.95, dim: 0.25 },
  { y: 16, scale: 0.9, dim: 0.45 },
] as const

/**
 * A live iOS-style notification stack: example messages of the product at
 * work. Every 2.6 s the front card slides up and fades, the next springs
 * forward and a new one enters at the back (a loop of five). Paused while the
 * page is hidden. Transform and opacity only; the cards are solid section
 * colour, so there is no backdrop-filter at all. The messages are examples
 * (names and amounts), the fee is the live one when known.
 */
export function NotificationStack({ play }: { play: boolean }) {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const fee = useFeeLabel()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!play)
      return
    let timer: ReturnType<typeof setInterval> | undefined
    const run = () => {
      clearInterval(timer)
      timer = document.hidden ? undefined : setInterval(setTick, STEP_MS, (n: number) => n + 1)
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', run)
    }
  }, [play])

  // The tile inverts the page: a dark tile with the dark-theme logo in light, and the reverse.
  const Mark = theme === 'dark' ? LogoLight : LogoDark

  return (
    <div className="relative w-full max-w-[343px]" style={{ height: NOTE_H + 24 }}>
      <AnimatePresence initial={false}>
        {DEPTH.map((d, i) => {
          const key = tick + i
          const note = NOTES[key % NOTES.length]
          return (
            <m.div
              key={key}
              className="gl-note absolute inset-x-0 top-0 flex flex-col justify-center gap-1 rounded-card px-3.5"
              style={{ height: NOTE_H, zIndex: 3 - i, originY: 1 }}
              initial={play ? { y: 30, scale: 0.85, opacity: 0 } : { y: d.y + 24, scale: d.scale, opacity: 0 }}
              animate={play ? { y: d.y, scale: d.scale, opacity: 1 } : { y: d.y + 24, scale: d.scale, opacity: 0 }}
              exit={{ y: -26, scale: 1.02, opacity: 0, transition: { duration: ONBOARDING.note, ease: EASE_EXIT } }}
              transition={{ type: 'spring', stiffness: 260, damping: 26, delay: play && tick === 0 ? 0.12 + i * 0.06 : 0 }}
            >
              <div className="flex items-center gap-2">
                <span className="gl-note-mark flex size-5 flex-none items-center justify-center">
                  <Mark viewBox={LOGO_BOX} className="gl-logo-bright block w-4" />
                </span>
                <Caption level="1" weight="2" Component="span" className="flex-1">Gasless</Caption>
                <Caption level="1" Component="span" className="text-ds-hint">{t('onboarding.welcome.notes.now', 'now')}</Caption>
              </div>
              <Subheadline level="1" weight="2" Component="span" className="truncate">
                {t(`onboarding.welcome.notes.${note}.title`, DEFAULTS[note].title)}
              </Subheadline>
              <Subheadline level="1" weight="3" Component="span" className="truncate">
                {t(`onboarding.welcome.notes.${note}.body`, DEFAULTS[note].body, { fee })}
              </Subheadline>
              <m.div
                aria-hidden
                className="gl-note-dim pointer-events-none absolute inset-0 rounded-card"
                initial={false}
                animate={{ opacity: d.dim }}
                transition={{ duration: ONBOARDING.dim }}
              />
            </m.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
