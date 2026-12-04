/**
 * /__visual: dev-only showcase for docs/specs/011-visual-direction.md.
 *
 * Two contrasting Gasless identities (Volt, Weightless) on the same screens:
 * onboarding (welcome, passcode, biometry, add to home), home, and the state
 * placements. Built from TGUI (lists), Fluid Functionalism (controls), our brand
 * layer (hero, CTAs) and src/shared/ui/illustrations. `?d=volt|weightless` picks
 * the identity (for screenshots).
 *
 * Mounted by App.tsx only when import.meta.env.DEV, outside the startup loaders
 * (no backend, no wallet), so production builds drop it. Every amount, address
 * and passcode here is a static sample: no money or wallet logic is imported.
 */
import type { ComponentType, ReactNode } from 'react'
import { FluidProvider } from '@/shared/fluid/lib/fluid-provider'
import { untitleduiIcons } from '@/shared/fluid/lib/icons-untitledui'
import { Badge } from '@/shared/fluid/ui/badge'
import { InputCopy } from '@/shared/fluid/ui/input-copy'
import { Switch as FluidSwitch } from '@/shared/fluid/ui/switch'
import { Tabs, TabsItem, TabsPanel } from '@/shared/fluid/ui/tabs'
import { getTguiPlatform, hapticImpact, hapticNotify } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import {
  BiometryScan,
  GaslessMark,
  HomeScreenMockup,
  Mascot,
  StateArt,
  Sticker,
  VaultShield,
  WelcomeCoins,
} from '@/shared/ui/illustrations'
import { ThemeProvider, useTheme } from '@/shared/ui/theme-provider'
import NumberFlow from '@number-flow/react'
import { AppRoot, Avatar, Cell, Section } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowUp, Delete, Link01, SwitchHorizontal01 } from '@untitledui/icons'
import confetti from 'canvas-confetti'
import { domAnimation, LazyMotion, m, MotionConfig, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import '@/shared/fluid/fluid.css'
import './directions.css'

type Direction = 'volt' | 'weightless'

interface DirectionSpec {
  name: string
  line: string
  press: object
  scale: number
}

const DIRECTIONS: Record<Direction, DirectionSpec> = {
  volt: {
    name: 'Volt',
    line: 'Kinetic and loud. Lime on ink, a wide display face, bouncy springs, Zip the mascot and stickers.',
    press: { type: 'spring', stiffness: 600, damping: 14 },
    scale: 0.94,
  },
  weightless: {
    name: 'Weightless',
    line: 'Airy and premium. Ultraviolet light, thin big numerals, slow fluid motion, glass-orb art.',
    press: { type: 'spring', stiffness: 400, damping: 40 },
    scale: 0.98,
  },
}
const ORDER: Direction[] = ['volt', 'weightless']

const SAMPLE_ADDRESS = 'TQ5NnGvW8kR3xD9eQ2pYbJc7sLmA4uHfZo'
const SAMPLE_BALANCE = 1284.5
const SAMPLE_SENT = 25

function readDirection(): Direction {
  return new URLSearchParams(window.location.search).get('d') === 'weightless' ? 'weightless' : 'volt'
}

/** Untitled UI icons take width/height; our buttons pass size. */

function uui(Icon: ComponentType<any>) {
  return function UntitledIcon({ size = 22, className }: { size?: number, className?: string }) {
    return <Icon width={size} height={size} strokeWidth={2} className={className} aria-hidden />
  }
}
const SendIcon = uui(ArrowUp)
const ReceiveIcon = uui(ArrowDown)
const SwapIcon = uui(SwitchHorizontal01)
const LinkIcon = uui(Link01)
const DeleteIcon = uui(Delete)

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
  const [direction, setDirection] = useState<Direction>(readDirection)

  const choose = (d: Direction) => {
    setDirection(d)
    const url = new URL(window.location.href)
    url.searchParams.set('d', d)
    window.history.replaceState(null, '', url)
  }

  const volt = direction === 'volt'

  return (
    <AppRoot appearance={theme} platform={getTguiPlatform()} className="flex min-w-0 flex-1 flex-col">
      <FluidProvider shape="pill" size="default" icons={untitleduiIcons}>
        <div className={cn('ff-tma relative mx-auto flex w-full max-w-[440px] flex-col gap-6 pb-10', `gl-${direction}`)}>
          {!volt && (
            <div aria-hidden className="pointer-events-none absolute inset-x-[-20%] top-[-40px] h-[420px] overflow-hidden">
              <div className="gl-aurora absolute inset-0" />
            </div>
          )}

          <header className="relative flex flex-col gap-3 px-1 pt-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GaslessMark size={32} />
                <h1 className="gl-display text-[26px] leading-[32px]">Gasless</h1>
              </div>
              <span className="text-[13px] leading-[18px] text-ds-text-secondary">
                {`spec 011 · ${theme} · ${getTguiPlatform()}`}
              </span>
            </div>
            <Tabs idPrefix="direction" selectedIndex={ORDER.indexOf(direction)} onSelect={i => choose(ORDER[i])}>
              {ORDER.map((d, i) => <TabsItem key={d} index={i} label={DIRECTIONS[d].name} />)}
            </Tabs>
            <p className="text-[15px] leading-5 text-ds-text-secondary">{DIRECTIONS[direction].line}</p>
          </header>

          <Group label="Onboarding">
            <WelcomeFrame direction={direction} />
            <PasscodeIntroFrame direction={direction} />
            <PasscodeKeypadFrame />
            <BiometryFrame direction={direction} />
            <AddToHomeFrame direction={direction} />
          </Group>

          <Group label="Home">
            <HomeHero direction={direction} />
            <ActivityList />
          </Group>

          <FluidBlocks />

          <Group label="States">
            <StateCard
              label="Empty home"
              art={volt ? <Mascot mood="idle" size={132} /> : <StateArt scene="empty" />}
              title="Your wallet is ready"
              body="Receive USDT on TRON to get started. Fees are paid in USDT, so you never need TRX."
              actions={<BrandButton direction={direction}>Receive USDT</BrandButton>}
            />
            <Celebration direction={direction} />
            <StateCard
              label="Connect wallet"
              art={volt ? <StickerPlate><Sticker name="electric-plug" /></StickerPlate> : <StateArt scene="connect" />}
              title="Connect a TRON wallet"
              body="Pay from TronLink or another TRON wallet. You approve every payment in that wallet."
              actions={(
                <>
                  <BrandButton direction={direction}>Connect wallet</BrandButton>
                  <BrandButton direction={direction} quiet>Not now</BrandButton>
                </>
              )}
            />
            <StateCard
              label="Error (load or network only)"
              art={volt ? <Mascot mood="oops" size={132} /> : <StateArt scene="error" />}
              title="Couldn't load your balance"
              body="Check your connection and try again. Your funds stay on the TRON network."
              actions={<BrandButton direction={direction} quiet>Try again</BrandButton>}
            />
          </Group>

          <p className="px-1 text-[13px] leading-[18px] text-ds-text-secondary">
            Zip, coins, vault, biometry, phone and orb art: drawn in code for Gasless. Stickers: Noto Animated Emoji
            by Google, CC BY 4.0. Fonts: Unbounded, Inter (OFL 1.1). UI: Fluid Functionalism, Telegram UI, Untitled UI
            icons (MIT).
          </p>
        </div>
      </FluidProvider>
    </AppRoot>
  )
}

/* ------------------------------------------------------------------ */
/* Building blocks of the showcase */

function Group({ label, children }: { label: string, children: ReactNode }) {
  return (
    <section aria-label={label} className="relative flex flex-col gap-4">
      <h2 className="gl-display px-1 text-[20px] leading-[26px]">{label}</h2>
      {children}
    </section>
  )
}

function BrandButton({ direction, quiet, hero, children, onClick }: {
  direction: Direction
  quiet?: boolean
  hero?: boolean
  children: ReactNode
  onClick?: () => void
}) {
  const spec = DIRECTIONS[direction]
  const colours = hero
    ? { background: 'var(--gl-hero-cta-bg)', color: 'var(--gl-hero-cta-fg)' }
    : quiet
      ? { background: 'var(--gl-quiet-bg)', color: 'var(--gl-quiet-fg)' }
      : { background: 'var(--gl-primary-bg)', color: 'var(--gl-primary-fg)' }
  return (
    <m.button
      type="button"
      whileTap={{ scale: spec.scale }}
      transition={spec.press}
      onClick={() => {
        hapticImpact('light')
        onClick?.()
      }}
      style={colours}
      className={cn(
        'flex h-[52px] w-full items-center justify-center rounded-full px-6 text-[17px] font-semibold leading-[22px]',
        direction === 'volt' && 'gl-display text-[15px] uppercase tracking-[0.02em]',
      )}
    >
      {children}
    </m.button>
  )
}

/** A phone-sized frame for one onboarding step. */
function Frame({ label, hero, children }: { label: string, hero?: boolean, children: ReactNode }) {
  return (
    <div
      aria-label={label}
      role="group"
      className={cn('relative flex min-h-[600px] flex-col overflow-hidden rounded-[32px] px-6 pb-6 pt-8', !hero && 'bg-ds-surface')}
      style={hero ? { background: 'var(--gl-hero-bg)', color: 'var(--gl-hero-fg)' } : undefined}
    >
      <span className="absolute left-5 top-3 text-[13px] leading-[18px] opacity-80">{label}</span>
      {children}
    </div>
  )
}

function WelcomeFrame({ direction }: { direction: Direction }) {
  return (
    <Frame label="1 · Welcome" hero>
      <WelcomeCoins className="-mx-6 mt-2 aspect-[1/0.95]" />
      <div className="mt-auto flex flex-col items-center gap-3 text-center">
        <div className="flex items-center gap-2 text-[17px] font-semibold">
          <GaslessMark variant="glyph" size={22} />
          <span className="gl-display">gasless</span>
        </div>
        <p className="gl-display text-[30px] leading-[36px]">Send USDT. No TRX for gas.</p>
        <p className="text-[15px] leading-5">A wallet inside Telegram that pays network fees in USDT.</p>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <BrandButton direction={direction} hero>Get started</BrandButton>
        <p className="text-center text-[13px] leading-[18px]">
          By continuing you agree to the
          {' '}
          <a href="#terms" className="underline underline-offset-2">Terms</a>
          {' '}
          and
          {' '}
          <a href="#privacy" className="underline underline-offset-2">Privacy Policy</a>
          .
        </p>
      </div>
    </Frame>
  )
}

function PasscodeIntroFrame({ direction }: { direction: Direction }) {
  return (
    <Frame label="2 · Passcode intro">
      <div className="mt-10 flex flex-1 flex-col items-center gap-5 text-center">
        <VaultShield size={156} />
        <h3 className="gl-display text-[26px] leading-[32px]">Lock your wallet</h3>
        <p className="text-[15px] leading-5 text-ds-text-secondary">
          Set a passcode and Face ID. Forgot the passcode? Restore the wallet with your secret phrase. Gasless never stores it.
        </p>
      </div>
      <BrandButton direction={direction}>Set a passcode</BrandButton>
    </Frame>
  )
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const

/** Sample keypad: digits go into local state only (never stored or sent). */
function PasscodeKeypadFrame() {
  const [digits, setDigits] = useState(0)
  const press = (k: string) => {
    hapticImpact('light')
    setDigits(d => (k === 'del' ? Math.max(0, d - 1) : d >= 4 ? 1 : d + 1))
  }
  return (
    <Frame label="3 · Passcode (tap the keys)">
      <div className="mt-6 flex flex-col items-center gap-3 text-center">
        <Mascot mood={digits === 0 ? 'idle' : digits === 4 ? 'happy' : 'hide'} size={112} />
        <h3 className="gl-display text-[24px] leading-[30px]">Set a passcode</h3>
        <p className="text-[15px] leading-5 text-ds-text-secondary">Enter 4 digits</p>
        <div className="mt-2 flex gap-4" aria-label={`${digits} of 4 digits entered`} role="status">
          {[0, 1, 2, 3].map(i => (
            <m.span
              key={i}
              className="size-3.5 rounded-full border-2"
              style={{ borderColor: 'var(--gl-accent-text)' }}
              animate={{ backgroundColor: i < digits ? 'var(--gl-accent-text)' : 'rgba(0,0,0,0)', scale: i === digits - 1 ? [1, 1.3, 1] : 1 }}
              transition={{ duration: 0.2 }}
            />
          ))}
        </div>
        <button type="button" className="mt-1 min-h-11 text-[15px] font-medium" style={{ color: 'var(--gl-accent-text)' }}>
          Passcode options
        </button>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2">
        {KEYS.map(k => k === ''
          ? <span key="blank" />
          : (
              <button
                key={k}
                type="button"
                aria-label={k === 'del' ? 'Delete' : k}
                onClick={() => press(k)}
                className="flex h-[52px] items-center justify-center rounded-2xl bg-ds-fill text-[24px] font-medium active:bg-ds-fill-strong"
              >
                {k === 'del' ? <DeleteIcon size={24} /> : <span className="gl-num">{k}</span>}
              </button>
            ))}
      </div>
    </Frame>
  )
}

function BiometryFrame({ direction }: { direction: Direction }) {
  const [run, setRun] = useState(0)
  return (
    <Frame label="4 · Face ID">
      <div className="mt-14 flex flex-1 flex-col items-center gap-5 text-center">
        <button type="button" aria-label="Replay the scan" onClick={() => setRun(r => r + 1)}>
          <BiometryScan size={124} playKey={run} />
        </button>
        <h3 className="gl-display text-[26px] leading-[32px]">Turn on Face ID</h3>
        <p className="text-[15px] leading-5 text-ds-text-secondary">
          Confirm payments with a glance. Your passcode still works when Face ID can't.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <BrandButton direction={direction}>Turn on</BrandButton>
        <BrandButton direction={direction} quiet>Maybe later</BrandButton>
      </div>
    </Frame>
  )
}

function AddToHomeFrame({ direction }: { direction: Direction }) {
  return (
    <Frame label="5 · Add to Home Screen" hero>
      <HomeScreenMockup className="mt-6" />
      <div className="mt-auto flex flex-col gap-2 pt-6">
        <h3 className="gl-display text-[26px] leading-[32px]">Open Gasless in one tap</h3>
        <p className="text-[15px] leading-5">Add it to your Home Screen. It opens straight in Telegram.</p>
      </div>
      <div className="mt-5">
        <BrandButton direction={direction} hero>Add to Home Screen</BrandButton>
      </div>
    </Frame>
  )
}

function HomeHero({ direction }: { direction: Direction }) {
  const spec = DIRECTIONS[direction]
  const actions = [
    { label: 'Send', Icon: SendIcon },
    { label: 'Receive', Icon: ReceiveIcon },
    { label: 'Swap', Icon: SwapIcon },
    { label: 'Pay link', Icon: LinkIcon },
  ]
  return (
    <div className="flex flex-col gap-4">
      <div
        className="relative overflow-hidden p-6"
        style={{ background: 'var(--gl-card-bg)', color: 'var(--gl-card-fg)', borderRadius: 'var(--gl-card-radius)' }}
      >
        {direction === 'volt' && (
          // Volt motif: a "charge" meter, the opposite of a gas gauge.
          <div aria-hidden className="absolute right-6 top-7 flex gap-1">
            {[0, 1, 2, 3].map(i => (
              <span key={i} className="h-4 w-1.5 rounded-full" style={{ background: 'var(--gl-card-num)', opacity: 0.35 + i * 0.2 }} />
            ))}
          </div>
        )}
        <p className="text-[15px] font-medium leading-5">Balance</p>
        <div className="gl-num mt-2 flex items-baseline gap-2" style={{ color: 'var(--gl-card-num)' }}>
          <NumberFlow
            className={direction === 'volt' ? 'text-[42px] leading-[50px]' : 'text-[56px] leading-[64px]'}
            value={SAMPLE_BALANCE}
            format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
          />
          <span className="text-[17px] font-semibold leading-[22px] tracking-normal">USDT</span>
        </div>
        <p className="mt-3 text-[15px] leading-5">Fees in USDT, never TRX</p>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {actions.map(({ label, Icon }) => (
          <m.button
            key={label}
            type="button"
            whileTap={{ scale: spec.scale }}
            transition={spec.press}
            onClick={() => hapticImpact('light')}
            className="flex min-h-[76px] flex-col items-center gap-1.5"
          >
            <span
              className={cn('flex size-14 items-center justify-center', direction === 'volt' ? 'rounded-[20px]' : 'rounded-full')}
              style={{ background: 'var(--gl-action-bg)', color: 'var(--gl-action-fg)' }}
            >
              <Icon size={24} />
            </span>
            <span className="text-[13px] font-medium leading-[18px] text-ds-text">{label}</span>
          </m.button>
        ))}
      </div>
    </div>
  )
}

/** TGUI keeps the in-app lists native; the brand only tints avatars and amounts. */
function ActivityList() {
  const rows = [
    { name: 'Anna K.', sub: 'Today, 14:02', amount: '+120.00' },
    { name: 'TQ5N…HfZo', sub: 'Yesterday · fee 1.20 USDT', amount: '−25.00' },
  ]
  return (
    <Section header="Activity · Telegram UI cells" className="overflow-hidden rounded-xl">
      {rows.map(r => (
        <Cell
          key={r.name}
          before={(
            <Avatar size={40} style={{ background: 'var(--gl-action-bg)', color: 'var(--gl-action-fg)' }}>
              <span className="gl-display text-[14px]">{r.name.slice(0, 1)}</span>
            </Avatar>
          )}
          subtitle={r.sub}
          after={<span className="gl-num text-[17px]">{r.amount}</span>}
        >
          {r.name}
        </Cell>
      ))}
    </Section>
  )
}

const TABS = ['Tokens', 'Activity', 'Links'] as const

/** Fluid Functionalism controls, re-accented by the identity (--fluid-accent). */
function FluidBlocks() {
  const [tab, setTab] = useState(0)
  const [notify, setNotify] = useState(true)
  return (
    <Section header="Fluid Functionalism · Base UI · pill" className="overflow-hidden rounded-xl">
      <div className="flex flex-col gap-5 bg-ds-surface p-4">
        <Tabs idPrefix="ff-demo" selectedIndex={tab} onSelect={setTab}>
          {TABS.map((label, i) => <TabsItem key={label} index={i} label={label} />)}
        </Tabs>
        {TABS.map((label, i) => (
          <TabsPanel key={label} index={i} selectedIndex={tab} idPrefix="ff-demo">
            <p className="text-[15px] leading-5 text-ds-text-secondary">
              {i === 0 && 'One pill glides between tabs; the label bolds without reflow (Inter opsz + wght).'}
              {i === 1 && 'Fluid hover is mouse-only: on phones the pill moves on tap.'}
              {i === 2 && 'Payment links would live on the web /pay pages.'}
            </p>
          </TabsPanel>
        ))}
        <InputCopy label="Your TRON address (USDT TRC-20)" value={SAMPLE_ADDRESS} />
        <FluidSwitch label="Notify me when USDT arrives" checked={notify} onToggle={() => setNotify(v => !v)} />
        <div className="flex flex-wrap gap-2">
          <Badge color="accent">Gasless</Badge>
          <Badge color="green" variant="dot">Confirmed</Badge>
          <Badge color="amber" variant="dot">Pending</Badge>
          <Badge color="red" variant="dot">Failed</Badge>
        </div>
      </div>
    </Section>
  )
}

/** Volt: stickers sit on a tilted lime plate, like a sticker on a laptop. */
function StickerPlate({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex size-[140px] items-center justify-center">
      <div
        aria-hidden
        className="absolute inset-[10px] rotate-[-8deg] rounded-[36px]"
        style={{ background: 'var(--gl-plate)', boxShadow: 'inset 0 0 0 1.5px var(--gl-plate-ring)' }}
      />
      <div className="relative">{children}</div>
    </div>
  )
}

function StateCard({ label, art, title, body, actions }: { label: string, art: ReactNode, title: string, body: string, actions: ReactNode }) {
  return (
    <Section header={label} className="overflow-hidden rounded-xl">
      <div className="flex flex-col items-center gap-4 bg-ds-surface px-5 pb-5 pt-6 text-center">
        {art}
        <div className="flex flex-col gap-2">
          <h3 className="gl-display text-[22px] leading-[28px]">{title}</h3>
          <p className="text-[15px] leading-5 text-ds-text-secondary">{body}</p>
        </div>
        <div className="flex w-full flex-col gap-2">{actions}</div>
      </div>
    </Section>
  )
}

function Celebration({ direction }: { direction: Direction }) {
  const [run, setRun] = useState(0)
  const [amount, setAmount] = useState(0)
  const reduced = useReducedMotion()

  // Sample moment: amount rolls up, art plays once, success haptic; Volt adds confetti.
  useEffect(() => {
    setAmount(0)
    const t = setTimeout(() => {
      setAmount(SAMPLE_SENT)
      hapticNotify('success')
      if (direction === 'volt' && !reduced) {
        confetti({
          particleCount: 80,
          spread: 75,
          startVelocity: 40,
          ticks: 170,
          origin: { y: 0.45 },
          colors: ['#c6f432', '#0e110d', '#ffffff'],
          shapes: ['square'],
          disableForReducedMotion: true,
        })
      }
    }, 250)
    return () => clearTimeout(t)
  }, [run, direction, reduced])

  return (
    <Section header="Transfer confirmed" className="overflow-hidden rounded-xl">
      <div className="flex flex-col items-center gap-3 bg-ds-surface px-5 pb-5 pt-6 text-center">
        {direction === 'volt'
          ? <StickerPlate><Sticker name="party-popper" playKey={run} /></StickerPlate>
          : <StateArt scene="success" playKey={run} size={140} />}
        <Badge color="green" variant="dot">Confirmed</Badge>
        <div className="gl-num text-[40px] leading-[48px]">
          <NumberFlow value={amount} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} suffix=" USDT" />
        </div>
        <p className="text-[15px] leading-5 text-ds-text-secondary">Sent to TQ5N…HfZo · fee 1.20 USDT, no TRX</p>
        <div className="mt-2 grid w-full grid-cols-2 gap-2">
          <BrandButton direction={direction} quiet onClick={() => setRun(r => r + 1)}>Replay</BrandButton>
          <BrandButton direction={direction}>Done</BrandButton>
        </div>
      </div>
    </Section>
  )
}
