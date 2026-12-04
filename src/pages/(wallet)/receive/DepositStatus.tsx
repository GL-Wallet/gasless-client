import type { DepositToken } from './useDepositWatch'
import { celebrate } from '@/shared/lib/celebrate'
import { SPRING } from '@/shared/lib/motion'
import { storageGet, storageSet } from '@/shared/lib/safe-storage'
import { useMainButton } from '@/shared/lib/telegram'
import { CoinRain } from '@/shared/ui/coin-rain'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import NumberFlow from '@number-flow/react'
import { Button, Cell, Text, Title } from '@telegram-apps/telegram-ui'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { POLL_MS } from './useDepositWatch'

/**
 * "Waiting for your deposit" (GLASS-AND-LIFE C "Receive"): the 👀 sticker, how
 * often we check, and a live pulse dot that breathes while the page watches.
 */
export function WaitingRow({ ready }: { ready: boolean }) {
  const { t } = useTranslation()
  return (
    <div aria-live="polite" className="rl-status walt-card" data-testid="deposit-status" data-status="waiting" data-ready={ready || undefined}>
      <Cell
        className="!min-h-14 !bg-transparent"
        before={<Sticker name={STICKER_FOR.depositWaiting} size={32} />}
        subtitle={t('receive.deposit.checking', { defaultValue: 'Checking every {{s}} seconds', s: POLL_MS / 1000 })}
        after={(
          <span className="rl-live" role="img" aria-label={t('receive.deposit.live', 'Watching')}>
            <span className="rl-live__dot" />
          </span>
        )}
      >
        {t('receive.deposit.waiting', 'Waiting for your deposit')}
      </Cell>
    </div>
  )
}

/**
 * The deposit landed: the page turns into this moment. The 💰 sticker pops in,
 * the amount rolls up from 0 ("+50 USDT"), and the first deposit into this
 * wallet gets confetti and a success haptic (once per wallet on this device).
 * "Done" goes back to where Receive was opened from.
 */
export function DepositCelebration({ amount, token, address, onDone }: { amount: number, token: DepositToken, address: string, onDone: () => void }) {
  const { t, i18n } = useTranslation()
  const [shown, setShown] = useState(0)
  const doneText = t('receive.deposit.done', 'Done')
  const native = useMainButton({ text: doneText, onClick: onDone })

  useEffect(() => {
    const roll = setTimeout(() => setShown(amount), 220)
    const key = `gasless.celebrated.firstDeposit.${address}`
    if (storageGet('local', key) !== '1') {
      storageSet('local', key, '1')
      void celebrate()
    }
    return () => clearTimeout(roll)
  }, [amount, address])

  return (
    <m.section
      key="celebration"
      aria-live="polite"
      className="rl-celebrate"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING.layout}
      data-testid="deposit-celebration"
    >
      <span aria-hidden className="rl-ambient" />
      {/* The same coin rain as Home's "money arrived". */}
      <CoinRain playKey={`${address}-${amount}`} />
      <m.span initial={{ scale: 0.3, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...SPRING.pop, delay: 0.05 }} className="inline-flex">
        <Sticker name={STICKER_FOR.depositReceived} size={140} loop="once" />
      </m.span>
      <Title level="1" weight="1" Component="h1" className="rl-celebrate__amount tabular text-ds-text">
        <NumberFlow value={shown} locales={i18n.language} prefix="+" suffix={` ${token}`} format={{ maximumFractionDigits: 6 }} />
      </Title>
      <Text className="text-ds-text">{t('receive.deposit.receivedTitle', 'received')}</Text>
      <Text className="text-ds-text-secondary">{t('receive.deposit.receivedSub', 'It is in your wallet now.')}</Text>
      <span className="sr-only">{t('receive.deposit.received', { defaultValue: '{{amount}} {{token}} received', amount, token })}</span>
      {!native && (
        <Button mode="filled" size="l" stretched className="mt-6" onClick={onDone} data-testid="deposit-done">
          {doneText}
        </Button>
      )}
    </m.section>
  )
}
