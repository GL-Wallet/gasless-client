/**
 * /__visual: dev-only showcase for docs/specs/011-visual-direction.md.
 *
 * The Telegram-native Gasless direction (owner decision 2026-12-04: "keep tg
 * direction, with Walt stuff"): themeParams colours only, the system font, Walt
 * timing (160 ms crossfades, calm springs, one bouncy move: the success check),
 * Telegram UI components, and Walt-like art from src/shared/ui/illustrations
 * (Fluent Emoji stickers, our own coins and phone).
 *
 * Mounted by App.tsx only when import.meta.env.DEV, outside the startup loaders
 * (no backend, no wallet), so production builds drop it. Every amount, address
 * and passcode here is a static sample: no money or wallet logic is imported.
 */
import type { ReactNode } from 'react'
import { getTguiPlatform, hapticImpact, hapticNotify } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import {
  BiometryScan,
  GaslessMark,
  HeroSurface,
  HomeScreenMockup,
  StateArt,
  Sticker,
  STICKER_FOR,
  VaultShield,
  WelcomeCoins,
} from '@/shared/ui/illustrations'
import { ThemeProvider, useTheme } from '@/shared/ui/theme-provider'
import NumberFlow from '@number-flow/react'
import { AppRoot, Avatar, Button, Cell, Placeholder, Section, SegmentedControl, Switch } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp, Copy, Delete, Link } from 'lucide-react'
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'motion/react'
import { useEffect, useId, useState } from 'react'

const SAMPLE_ADDRESS = 'TQ5N…HfZo'
const SAMPLE_BALANCE = 1284.5
const SAMPLE_SENT = 25

/** Walt timing: a 160 ms crossfade between screens and states. */
const CROSSFADE = { duration: 0.16, ease: 'easeOut' } as const

/**
 * TGUI's mode="white" sets no text colour, so on the white-text hero it reads
 * white on white. Walt-style fix: a deeper accent (>= 4.5:1 on white).
 */
const HERO_CTA = { color: 'color-mix(in srgb, var(--ds-accent) 70%, #000000)' } as const

export function VisualShowcasePage() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation}>
          <Root />
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  )
}

function Root() {
  const { theme } = useTheme()
  return (
    <AppRoot appearance={theme} platform={getTguiPlatform()} className="flex min-w-0 flex-1 flex-col">
      <div className="relative mx-auto flex w-full max-w-[440px] flex-col gap-8 pb-10 [&>*]:shrink-0">
        <header className="flex items-center justify-between gap-3 px-1 pt-2">
          <div className="flex items-center gap-2">
            <GaslessMark size={32} decorative />
            <h1 className="text-[22px] font-bold leading-7">Gasless · Telegram-native</h1>
          </div>
          <span className="text-[13px] leading-[18px] text-ds-text-secondary">{`${theme} · ${getTguiPlatform()}`}</span>
        </header>

        <Group label="Onboarding">
          <Frame label="1 · Welcome" hero><WelcomeStep /></Frame>
          <Frame label="2 · Passcode intro"><PasscodeIntroStep /></Frame>
          <Frame label="3 · Passcode (tap the keys)"><PasscodeStep /></Frame>
          <Frame label="4 · Face ID"><BiometryStep /></Frame>
          <Frame label="5 · Add to Home Screen" hero><AddToHomeStep /></Frame>
          <OnboardingFlow />
        </Group>

        <Group label="Home">
          <Home />
        </Group>

        <Group label="States">
          <Celebration />
          <StateCard
            label="First USDT received"
            art={<StateArt scene="success" />}
            title="Your first USDT is here"
            body="120.00 USDT arrived from Anna K."
            action={<Button size="l" stretched>Open wallet</Button>}
          />
          <StateCard
            label="Empty home"
            art={<StateArt scene="empty" />}
            title="Your wallet is ready"
            body="Receive USDT on TRON to get started. Network fees are paid in USDT."
            action={<Button size="l" stretched>Receive USDT</Button>}
          />
          <StateCard
            label="Connect wallet"
            art={<StateArt scene="connect" />}
            title="Connect a TRON wallet"
            body="Pay from TronLink or another TRON wallet. You approve every payment in that wallet."
            action={(
              <div className="flex w-full flex-col gap-2">
                <Button size="l" stretched>Connect wallet</Button>
                <Button size="l" stretched mode="bezeled">Not now</Button>
              </div>
            )}
          />
          <StateCard
            label="Error (load or network only)"
            art={<StateArt scene="error" />}
            title="Couldn't load your balance"
            body="Check your connection and try again. Your funds stay on the TRON network."
            action={<Button size="l" stretched mode="bezeled">Try again</Button>}
          />
        </Group>

        <p className="px-1 text-[13px] leading-[18px] text-ds-text-secondary">
          Stickers: Fluent Emoji by Microsoft (MIT). Coins, Face ID, phone and app icon: drawn in code for Gasless.
          UI: Telegram UI (MIT), Lucide icons (ISC). Font: the system font.
        </p>
      </div>
    </AppRoot>
  )
}

/* ------------------------------------------------------------------ */
/* Showcase scaffolding */

function Group({ label, children }: { label: string, children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} data-shot={label.toLowerCase().replace(/\W+/g, '-')} className="flex flex-col gap-4 [&>*]:shrink-0">
      <h2 id={id} className="px-1 text-[20px] font-semibold leading-[25px]">{label}</h2>
      {children}
    </section>
  )
}

/** A phone-sized frame for one onboarding step: Telegram bg, or the blue hero. */
function Frame({ label, hero, children }: { label: string, hero?: boolean, children: ReactNode }) {
  const id = useId()
  const Surface = hero ? HeroSurface : 'div'
  return (
    <Surface
      aria-labelledby={id}
      data-frame={label.slice(0, 1)}
      role="group"
      className={cn('relative flex min-h-[640px] flex-col overflow-hidden rounded-[28px]', !hero && 'bg-ds-plain-bg text-ds-text')}
    >
      <span id={id} className={cn('absolute left-5 top-3 z-10 text-[13px] leading-[18px]', hero ? 'text-white/80' : 'text-ds-text-secondary')}>{label}</span>
      {children}
    </Surface>
  )
}

/* ------------------------------------------------------------------ */
/* Onboarding steps (Walt structure, our art and copy) */

function WelcomeStep({ onNext }: { onNext?: () => void }) {
  return (
    <div className="flex flex-1 flex-col px-6 pb-6 pt-10">
      <WelcomeCoins className="-mx-6 aspect-[1/0.92]" />
      <div className="mt-auto flex flex-col items-center gap-3 text-center">
        <div className="flex items-center gap-1.5 text-[17px] font-semibold text-white/85">
          <GaslessMark variant="glyph" size={20} />
          gasless
        </div>
        <p className="text-[30px] font-bold leading-9 tracking-[-0.01em]">
          Send USDT on TRON without TRX for fees
        </p>
      </div>
      <div className="mt-8 flex flex-col gap-3">
        <Button size="l" stretched mode="white" style={HERO_CTA} onClick={onNext}>Get started</Button>
        <p className="text-center text-[13px] leading-[18px] text-white/90">
          By continuing you agree to the
          {' '}
          <a href="#terms" className="font-medium text-white underline-offset-2 hover:underline">Terms</a>
          {' '}
          and
          {' '}
          <a href="#privacy" className="font-medium text-white underline-offset-2 hover:underline">Privacy Policy</a>
          .
        </p>
      </div>
    </div>
  )
}

function StepBody({ art, title, body, children }: { art: ReactNode, title: string, body: string, children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col px-6 pb-6 pt-10">
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {art}
        <h3 className="mt-2 text-[28px] font-bold leading-[34px] tracking-[-0.01em]">{title}</h3>
        <p className="text-[17px] leading-[22px] text-ds-text">{body}</p>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  )
}

function PasscodeIntroStep({ onNext }: { onNext?: () => void }) {
  return (
    <StepBody
      art={<VaultShield size={120} />}
      title="Set up a passcode and Face ID"
      body="They lock this wallet on your phone. Your secret phrase stays the only way to restore it."
    >
      <Button size="l" stretched onClick={onNext}>Set passcode</Button>
      <p className="text-center text-[13px] leading-[18px] text-ds-text-secondary">
        Forgot the passcode? Restore the wallet with your secret phrase.
      </p>
    </StepBody>
  )
}

const KEYS = [
  ['1', ''],
  ['2', 'ABC'],
  ['3', 'DEF'],
  ['4', 'GHI'],
  ['5', 'JKL'],
  ['6', 'MNO'],
  ['7', 'PQRS'],
  ['8', 'TUV'],
  ['9', 'WXYZ'],
  ['', ''],
  ['0', ''],
  ['del', ''],
] as const

/** Sample keypad: digits go into local state only (never stored or sent). */
function PasscodeStep({ onNext }: { onNext?: () => void }) {
  const [digits, setDigits] = useState(0)

  useEffect(() => {
    if (digits < 4)
      return
    const t = setTimeout(() => {
      setDigits(0)
      onNext?.()
    }, 350)
    return () => clearTimeout(t)
  }, [digits, onNext])

  const press = (k: string) => {
    hapticImpact('light')
    setDigits(d => (k === 'del' ? Math.max(0, d - 1) : Math.min(4, d + 1)))
  }

  return (
    <div className="flex flex-1 flex-col pt-10">
      <div className="flex flex-1 flex-col items-center gap-3 px-6 text-center">
        <Sticker name={STICKER_FOR.passcodeEntry} size={112} plays={true} />
        <h3 className="mt-2 text-[28px] font-bold leading-[34px] tracking-[-0.01em]">Set a passcode</h3>
        <p className="text-[17px] leading-[22px]">Enter 4 digits</p>
        <div className="mt-5 flex gap-5">
          <span role="status" className="sr-only">{`${digits} of 4 digits entered`}</span>
          {[0, 1, 2, 3].map(i => (
            <span
              key={i}
              className={cn('size-4 rounded-full border-[1.5px] border-ds-text transition-colors duration-150', i < digits && 'bg-ds-text')}
            />
          ))}
        </div>
        <button type="button" className="mt-auto min-h-11 text-[17px] text-ds-link">Passcode options</button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-t-[24px] bg-ds-fill px-1.5 pb-6 pt-2">
        {KEYS.map(([k, letters], i) => k === ''
          ? <span key={`blank-${i}`} />
          : (
              <button
                key={k}
                type="button"
                aria-label={k === 'del' ? 'Delete' : k}
                onClick={() => press(k)}
                className={cn(
                  'flex h-[54px] flex-col items-center justify-center rounded-[10px] transition-colors duration-100',
                  k === 'del'
                    ? 'active:bg-ds-fill-strong'
                    : 'bg-ds-plain-bg shadow-[0_1px_0_rgb(0_0_0/0.12)] active:bg-ds-fill-strong [.dark_&]:bg-[color-mix(in_srgb,var(--ds-text)_16%,var(--ds-plain-bg))]',
                )}
              >
                {k === 'del'
                  ? <Delete size={24} aria-hidden />
                  : (
                      <>
                        <span className="text-[25px] leading-[28px]">{k}</span>
                        {letters && <span className="text-[10px] font-semibold leading-3 tracking-[0.18em]">{letters}</span>}
                      </>
                    )}
              </button>
            ))}
      </div>
    </div>
  )
}

function BiometryStep({ onNext }: { onNext?: () => void }) {
  const [run, setRun] = useState(0)
  return (
    <StepBody
      art={<BiometryScan size={112} playKey={run} />}
      title="Turn on Face ID"
      body="Open the wallet and confirm payments without typing your passcode."
    >
      <Button
        size="l"
        stretched
        onClick={() => {
          setRun(r => r + 1)
          onNext?.()
        }}
      >
        Turn on Face ID
      </Button>
      <Button size="l" stretched mode="plain" onClick={onNext}>Maybe later</Button>
    </StepBody>
  )
}

function AddToHomeStep({ onNext }: { onNext?: () => void }) {
  return (
    <div className="flex flex-1 flex-col px-6 pb-6">
      <HomeScreenMockup />
      <div className="mt-auto flex flex-col gap-2 pt-6">
        <h3 className="text-[28px] font-bold leading-[34px] tracking-[-0.01em]">Open Gasless in one tap</h3>
        <p className="text-[17px] leading-[22px] text-white/90">Add Gasless to your Home Screen. It opens straight in Telegram.</p>
      </div>
      <div className="mt-6">
        <Button size="l" stretched mode="white" style={HERO_CTA} onClick={onNext}>Add to Home Screen</Button>
      </div>
    </div>
  )
}

const STEPS = [
  { hero: true, Step: WelcomeStep },
  { hero: false, Step: PasscodeIntroStep },
  { hero: false, Step: PasscodeStep },
  { hero: false, Step: BiometryStep },
  { hero: true, Step: AddToHomeStep },
] as const

/** The same steps as one flow, with Walt's 160 ms crossfade between them. */
function OnboardingFlow() {
  const [step, setStep] = useState(0)
  const { hero, Step } = STEPS[step]
  const next = () => setStep(s => (s + 1) % STEPS.length)
  return (
    <div data-frame="flow" className="relative grid min-h-[640px] overflow-hidden rounded-[28px] bg-ds-plain-bg text-ds-text">
      <AnimatePresence initial={false}>
        <m.div
          key={step}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={CROSSFADE}
          className={cn('col-start-1 row-start-1 flex flex-col', hero ? 'tg-hero' : 'bg-ds-plain-bg')}
        >
          <span className={cn('px-5 pt-3 text-[13px] leading-[18px]', hero ? 'text-white/80' : 'text-ds-text-secondary')}>
            {`Live flow · step ${step + 1} of ${STEPS.length} · 160 ms crossfade`}
          </span>
          <Step onNext={next} />
        </m.div>
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Home: plain Telegram surfaces, accent only on actions and links */

const TABS = ['Tokens', 'Activity'] as const

function Home() {
  const [tab, setTab] = useState(0)
  const [notify, setNotify] = useState(true)
  const actions = [
    { label: 'Send', Icon: ArrowUp },
    { label: 'Receive', Icon: ArrowDown },
    { label: 'Swap', Icon: ArrowLeftRight },
    { label: 'Pay link', Icon: Link },
  ]
  return (
    <div className="flex flex-col gap-4 [&>*]:shrink-0">
      <div className="flex flex-col items-center gap-1 rounded-[20px] bg-ds-surface px-4 pb-5 pt-6">
        <p className="text-[15px] leading-5 text-ds-text-secondary">Total balance</p>
        <div className="flex items-baseline gap-1.5">
          <NumberFlow className="text-[44px] font-bold leading-[52px] tracking-[-0.02em]" value={SAMPLE_BALANCE} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
          <span className="text-[20px] font-semibold text-ds-text-secondary">USDT</span>
        </div>
        <div className="mt-4 grid w-full grid-cols-4 gap-2">
          {actions.map(({ label, Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => hapticImpact('light')}
              className="flex min-h-[72px] flex-col items-center gap-1.5 rounded-2xl transition-opacity duration-150 active:opacity-60"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-ds-accent text-ds-on-accent">
                <Icon size={22} aria-hidden />
              </span>
              <span className="text-[13px] leading-[18px] text-ds-link">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TGUI's control is height: 100%: a block wrapper keeps it at its own height. */}
      <div>
        <SegmentedControl>
          {TABS.map((label, i) => (
            <SegmentedControl.Item key={label} selected={tab === i} onClick={() => setTab(i)}>{label}</SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      <div className="grid">
        <AnimatePresence initial={false}>
          <m.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={CROSSFADE} className="col-start-1 row-start-1">
            {tab === 0
              ? (
                  <Section className="overflow-hidden rounded-xl">
                    <Cell
                      before={<Avatar size={40} acronym="U" style={{ background: 'var(--ds-accent-tint)', color: 'var(--ds-link)' }} />}
                      subtitle="TRON network"
                      after={<span className="text-[17px]">1,284.50</span>}
                    >
                      USDT
                    </Cell>
                  </Section>
                )
              : (
                  <Section className="overflow-hidden rounded-xl">
                    {[
                      { name: 'Anna K.', sub: 'Today, 14:02', amount: '+120.00', incoming: true },
                      { name: SAMPLE_ADDRESS, sub: 'Yesterday · fee 1.20 USDT', amount: '−25.00', incoming: false },
                    ].map(r => (
                      <Cell
                        key={r.name}
                        before={<Avatar size={40} acronym={r.name.slice(0, 1)} />}
                        subtitle={r.sub}
                        after={<span className={cn('text-[17px]', r.incoming && 'text-ds-success')}>{r.amount}</span>}
                      >
                        {r.name}
                      </Cell>
                    ))}
                  </Section>
                )}
          </m.div>
        </AnimatePresence>
      </div>

      <Section header="Telegram UI cells" className="overflow-hidden rounded-xl">
        <Cell subtitle="USDT · TRON (TRC-20)" after={<Copy size={20} aria-hidden className="text-ds-link" />} onClick={() => hapticImpact('light')}>
          {SAMPLE_ADDRESS}
        </Cell>
        <Cell Component="label" after={<Switch checked={notify} onChange={() => setNotify(v => !v)} />}>
          Notify me when USDT arrives
        </Cell>
      </Section>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* States: TGUI Placeholder + a sticker, like Walt */

function StateCard({ label, art, title, body, action }: { label: string, art: ReactNode, title: string, body: string, action: ReactNode }) {
  return (
    <Section header={label} className="overflow-hidden rounded-xl">
      <Placeholder header={title} description={body} action={action} className="bg-ds-surface">
        {art}
      </Placeholder>
    </Section>
  )
}

/** Transfer sent: the check pops (the one bouncy spring), the amount rolls up, success haptic. */
function Celebration() {
  const [run, setRun] = useState(0)
  const [amount, setAmount] = useState(0)

  useEffect(() => {
    setAmount(0)
    const t = setTimeout(() => {
      setAmount(SAMPLE_SENT)
      hapticNotify('success')
    }, 200)
    return () => clearTimeout(t)
  }, [run])

  return (
    <Section header="Transfer sent" className="overflow-hidden rounded-xl">
      <div className="flex flex-col items-center gap-2 bg-ds-surface px-5 pb-5 pt-6 text-center">
        <Sticker name={STICKER_FOR.successCheck} size={96} entrance="pop" playKey={run} />
        <div className="mt-2 text-[34px] font-bold leading-[41px] tracking-[-0.01em]">
          <NumberFlow value={amount} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} suffix=" USDT" />
        </div>
        <p className="text-[15px] leading-5 text-ds-text-secondary">{`Sent to ${SAMPLE_ADDRESS} · fee 1.20 USDT`}</p>
        <div className="mt-3 grid w-full grid-cols-2 gap-2">
          <Button size="l" stretched mode="bezeled" onClick={() => setRun(r => r + 1)}>Show again</Button>
          <Button size="l" stretched>Done</Button>
        </div>
      </div>
    </Section>
  )
}
