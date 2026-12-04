import type { ReactNode } from 'react'
import { api } from '@/kernel/api'
import { EASE_IOS, SPRING } from '@/shared/lib/motion'
import { GoldStars } from '@/shared/ui/illustration'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { BANDWIDTH_TRX, feePerTransfer, useFeeRange } from '@/widgets/wallet-home/blocks'
import NumberFlow from '@number-flow/react'
import { useQuery } from '@tanstack/react-query'
import { Caption, Subheadline } from '@telegram-apps/telegram-ui'
import { animate, m } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { afterBootSplash } from './welcome-variant'

/** The splash's logo (index.html `.glb-l`: the logo's own 256 x 134 box at 200 x 105). */
const LOGO_BOX = '60 120 256 134'

/**
 * Variant 1, splash continuity: the original logo with the splash's gold stars
 * starts exactly where the splash drew it (`--gl-top`, 47% of the viewport) and
 * glides up into place; three glass cards preview the product, pop in one by
 * one and then drift.
 */
export function WelcomeSplashHero() {
  const { t } = useTranslation()
  const { theme } = useTheme()
  const logoRef = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)

  useLayoutEffect(() => {
    const el = logoRef.current
    if (!el)
      return
    // The splash's own measure (index.html sets --gl-top the same way).
    const splashTop = Math.round(window.innerHeight * 0.47 - 52.5)
    const from = splashTop - el.getBoundingClientRect().top
    el.style.transform = `translateY(${from}px)`
    let controls: { stop: () => void } | undefined
    const cancel = afterBootSplash(() => {
      controls = animate(el, { y: [from, 0] }, { type: 'spring', stiffness: 140, damping: 22, mass: 1, delay: 0.2 })
      setShown(true)
    })
    return () => {
      cancel()
      controls?.stop()
    }
  }, [])

  const Logo = theme === 'dark' ? LogoDark : LogoLight
  return (
    <div className="flex w-full flex-col items-center gap-7">
      <div ref={logoRef} className="relative h-[105px] w-[200px] will-change-transform">
        <GoldStars />
        <Logo viewBox={LOGO_BOX} className="relative block h-[105px] w-[200px]" />
      </div>
      <div className="flex w-full max-w-[320px] flex-col gap-2.5">
        <PreviewCard shown={shown} i={0} shift={-14} icon={<Sticker name={STICKER_FOR.sending} size={30} />}>
          {t('onboarding.welcome.preview.sent', 'Sent 250 USDT · fee ≈ $1')}
        </PreviewCard>
        <PreviewCard shown={shown} i={1} shift={18} icon={<span className="gl-welcome-in">+</span>} tone="in">
          {t('onboarding.welcome.preview.received', '+500 USDT received')}
        </PreviewCard>
        <PreviewCard shown={shown} i={2} shift={-4} icon={<Sticker name="party-popper" size={30} />}>
          {t('onboarding.welcome.preview.saved', 'Saved $2.70 on fees')}
        </PreviewCard>
      </div>
    </div>
  )
}

function PreviewCard({ shown, i, shift, icon, tone, children }: { shown: boolean, i: number, shift: number, icon: ReactNode, tone?: 'in', children: ReactNode }) {
  return (
    <m.div
      className="self-center"
      style={{ x: shift }}
      initial={{ opacity: 0, scale: 0.8, y: 14 }}
      animate={shown ? { opacity: 1, scale: 1, y: 0 } : undefined}
      transition={{ ...SPRING.pop, delay: 0.75 + i * 0.16 }}
    >
      <div className="gl-welcome-drift glass flex items-center gap-2.5 rounded-pill py-2 pl-2 pr-4" style={{ animationDelay: `${-i * 1.7}s` }}>
        <span className="flex size-[30px] flex-none items-center justify-center">{icon}</span>
        <Subheadline level="1" weight="2" Component="span" className={tone === 'in' ? 'text-ds-success-fill' : undefined}>
          {children}
        </Subheadline>
      </div>
    </m.div>
  )
}

/** Variant 2, one hero sticker: the flying-money sticker on an accent glow, stars around it. */
export function WelcomeStickerHero() {
  return (
    <div className="relative flex h-[220px] w-full items-center justify-center">
      <div aria-hidden className="gl-welcome-glow" />
      <GoldStars spread={1.05} />
      <m.div
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...SPRING.pop, delay: 0.1 }}
        className="relative"
      >
        <Sticker name={STICKER_FOR.sending} size={160} />
      </m.div>
    </div>
  )
}

/** Typical USD fees when the live ones are unknown (labelled "about"). */
const TYPICAL = { regular: 3.6, gasless: 1 }

/**
 * Live per-transfer fees in USD to a wallet that already holds USDT: Gasless
 * (relay minFee + bandwidth) and a plain TRC-20 transfer (networkMinFee +
 * bandwidth), at the TRX price from /exchange/info. Undefined unless both are
 * known and the network fee is a real comparison (the server echoes its own
 * fee when it has none).
 */
function useLiveFees() {
  const range = useFeeRange()
  const info = useQuery({ queryKey: ['exchange-info'], queryFn: api.exchangeInfo, staleTime: 60_000, retry: 1 })
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    // Never hold the card for long: after 1.5 s the typical prices show.
    const timer = setTimeout(setWaited, 1500, true)
    return () => clearTimeout(timer)
  }, [])
  const usdPerTrx = info.data?.rate ? 1 / info.data.rate : undefined
  const r = range.data
  const live = r && usdPerTrx !== undefined && r.networkMinFee !== undefined && r.networkMinFee > r.minFee
    ? { regular: (r.networkMinFee + BANDWIDTH_TRX) * usdPerTrx, gasless: feePerTransfer(r) * usdPerTrx }
    : undefined
  const ready = !!live || waited || (!range.isPending && !info.isPending)
  return { live, ready }
}

/** The first settled answer, kept: the bars never jump once they have grown. */
function useSettledFees() {
  const { live, ready } = useLiveFees()
  const [kept, setKept] = useState<{ live?: { regular: number, gasless: number } } | undefined>()
  useEffect(() => {
    if (ready && !kept)
      setKept({ live })
  }, [ready, kept, live])
  return kept
}

const USD = { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 } as const

/** Variant 3, live fee comparison: two bars grow in a glass card, the Gasless amount rolls. */
export function WelcomeFeesHero() {
  const { t, i18n } = useTranslation()
  const settled = useSettledFees()
  const live = settled?.live
  const fees = live ?? TYPICAL
  const prefix = live ? '≈ ' : `${t('onboarding.welcome.fees.about', 'about')} `
  const ratio = Math.min(1, Math.max(0.12, fees.gasless / fees.regular))

  return (
    <div className="relative flex w-full flex-col items-center">
      <GoldStars spread={1.15} className="top-[-8px]" />
      {/* Waits (at most 1.5 s) for the live prices, so nothing jumps once the bars grow. */}
      {!settled && <div className="h-[150px]" />}
      {settled && (
        <m.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING.sheet, delay: 0.1 }}
          className="glass relative flex w-full max-w-[340px] flex-col gap-4 rounded-card p-4"
        >
          <FeeBar
            label={t('onboarding.welcome.fees.regular', 'Regular TRON transfer')}
            value={(
              <span className="text-ds-text-secondary">
                {prefix}
                <NumberFlow value={fees.regular} locales={i18n.language} format={USD} />
              </span>
            )}
            width={1}
            delay={0.35}
            tone="grey"
          />
          <FeeBar
            label={t('onboarding.welcome.fees.gasless', 'Gasless')}
            value={<RollingFee to={fees.gasless} prefix={prefix} from={fees.regular} />}
            width={ratio}
            delay={0.6}
            tone="accent"
          />
          <Caption level="2" Component="span" className="text-ds-text-secondary">
            {live
              ? t('onboarding.welcome.fees.live', 'Live network prices, per transfer')
              : t('onboarding.welcome.fees.typical', 'Typical prices, per transfer')}
          </Caption>
        </m.div>
      )}
    </div>
  )
}

/** Rolls down from the regular price to the Gasless one once the bar has grown. */
function RollingFee({ to, from, prefix }: { to: number, from: number, prefix: string }) {
  const { i18n } = useTranslation()
  const [value, setValue] = useState(from)
  useEffect(() => {
    const timer = setTimeout(setValue, 900, to)
    return () => clearTimeout(timer)
  }, [to])
  return (
    <span className="text-ds-accent">
      {prefix}
      <NumberFlow value={value} locales={i18n.language} format={USD} />
    </span>
  )
}

function FeeBar({ label, value, width, delay, tone }: { label: string, value: ReactNode, width: number, delay: number, tone: 'grey' | 'accent' }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <Subheadline level="1" weight="2" Component="span">{label}</Subheadline>
        <Subheadline level="1" weight="2" Component="span" className="tabular-nums">{value}</Subheadline>
      </div>
      <div className="gl-fee-track h-3 w-full overflow-hidden rounded-full">
        <m.div
          className={tone === 'accent' ? 'gl-fee-bar gl-fee-bar--accent h-full rounded-full' : 'gl-fee-bar h-full rounded-full'}
          initial={{ width: '0%' }}
          animate={{ width: `${Math.round(width * 100)}%` }}
          transition={{ duration: 0.9, ease: EASE_IOS, delay }}
        />
      </div>
    </div>
  )
}
