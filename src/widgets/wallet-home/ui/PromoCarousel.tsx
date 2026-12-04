import type { StickerName } from '@/shared/ui/illustrations'
import { notificationsEnabled } from '@/features/notifications'
import { isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { DURATION, EASE_IOS, navigateForward, prefersReducedMotion } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { IconButton, Tappable } from '@telegram-apps/telegram-ui'
import { ChevronRight, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type PromoId = 'invite' | 'connect' | 'notifications' | 'backup'

interface Promo {
  id: PromoId
  tone: 'invite' | 'notifications' | 'backup'
  title: string
  cta: string
  sticker: StickerName
  to: string
}

const STORE = 'home.promo.dismissed'
/** The backup slide is never gone for good: it returns a week after a dismiss (spec C). */
const BACKUP_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
const AUTO_MS = 5000
/** Auto-advance waits this long after the user touched, wheeled or swiped. */
const PAUSE_MS = 6000

function readDismissed(): Partial<Record<PromoId, number>> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<Record<PromoId, number>>
  }
  catch {
    return {}
  }
}

function isDismissed(id: PromoId, map: Partial<Record<PromoId, number>>) {
  const at = map[id]
  if (at === undefined)
    return false
  return id === 'backup' ? Date.now() - at < BACKUP_SNOOZE_MS : true
}

/**
 * Walt ref-44 promo carousel: 96 pt gradient cards (radius 20) with a Telegram
 * sticker bleeding off the right edge, a ✕ on glass-on-colour and pager dots.
 * Slides: invite friends (or connect a wallet, flag ownWallet), notifications
 * (only while off), recovery phrase backup (only while pending). Swipe with
 * scroll-snap; auto-advance every 5 s, paused on touch, off under reduced motion.
 */
export function PromoCarousel({ backupPending }: { backupPending: boolean }) {
  const { t } = useTranslation()
  const [dismissed, setDismissed] = useState(readDismissed)
  const [index, setIndex] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const pausedUntil = useRef(0)
  const pageScrolledAt = useRef(0)
  /** A finger, the mouse or keyboard focus is on the carousel. */
  const held = useRef(false)

  const all: (Promo | false)[] = [
    isFlagOn('ownWallet')
      ? { id: 'connect', tone: 'invite', title: t('home.promo.connect.title', 'Connect your wallet'), cta: t('home.promo.connect.cta', 'TronLink, OKX and more'), sticker: STICKER_FOR.connectWallet, to: ROUTES.CONNECT_WALLET }
      : { id: 'invite', tone: 'invite', title: t('home.promo.invite.title', 'Invite friends, get 10% of their fees'), cta: t('home.promo.invite.cta', 'Invite'), sticker: STICKER_FOR.inviteFriends, to: ROUTES.REFERRAL },
    !notificationsEnabled() && { id: 'notifications', tone: 'notifications', title: t('home.promo.notifications.title', 'Know the moment money arrives'), cta: t('home.promo.notifications.cta', 'Turn on notifications'), sticker: STICKER_FOR.notificationsOptIn, to: ROUTES.SETTINGS_NOTIFICATIONS },
    backupPending && { id: 'backup', tone: 'backup', title: t('home.promo.backup.title', 'Back up your wallet'), cta: t('home.promo.backup.cta', 'Save the recovery phrase'), sticker: STICKER_FOR.securityTip, to: `${ROUTES.SEED_PHRASE}?from=home` },
  ]
  const slides = all.filter((p): p is Promo => !!p && !isDismissed(p.id, dismissed))
  const count = slides.length
  const active = Math.min(index, Math.max(0, count - 1))

  /** Slide pitch: one card plus the 8 px gap. */
  const pitch = (el: HTMLElement) => el.clientWidth + 8
  const pause = () => {
    pausedUntil.current = Date.now() + PAUSE_MS
  }

  // Auto-advance (spec C): every 5 s, smooth scrollTo on the native snap track.
  // Held while a finger, the mouse or focus is on the carousel, for 6 s after any
  // user interaction, and while the page itself scrolls. Off under reduced motion.
  useEffect(() => {
    if (count < 2 || prefersReducedMotion())
      return
    const onPageScroll = (e: Event) => {
      if (e.target !== track.current)
        pageScrolledAt.current = Date.now()
    }
    document.addEventListener('scroll', onPageScroll, { capture: true, passive: true })
    const id = window.setInterval(() => {
      const el = track.current
      if (!el || document.hidden || held.current || Date.now() < pausedUntil.current || Date.now() - pageScrolledAt.current < 1000)
        return
      const next = (Math.round(el.scrollLeft / pitch(el)) + 1) % count
      el.scrollTo({ left: next * pitch(el), behavior: 'smooth' })
    }, AUTO_MS)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('scroll', onPageScroll, { capture: true })
    }
  }, [count])

  // Perf: the shine sweep (an infinite animation) and the sticker parallax layer run
  // only while the carousel is on screen; off screen the sweep is paused.
  const [onScreen, setOnScreen] = useState(true)
  useEffect(() => {
    const el = track.current
    if (!el || typeof IntersectionObserver === 'undefined')
      return
    const io = new IntersectionObserver(entries => setOnScreen(entries[entries.length - 1].isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [count])

  // A dismissed slide leaves the track: land on the same index without a jump.
  useLayoutEffect(() => {
    const el = track.current
    if (el)
      el.scrollLeft = active * pitch(el)
  }, [count]) // eslint-disable-line react-hooks/exhaustive-deps

  // Each slide entry replays its sticker once (the first slide plays on mount).
  const [plays, setPlays] = useState(0)
  const lastActive = useRef(active)
  useEffect(() => {
    if (lastActive.current !== active) {
      lastActive.current = active
      setPlays(n => n + 1)
    }
  }, [active])

  /** The sticker travels 1.3× the card while swiping (a light parallax). */
  const parallax = (el: HTMLElement) => {
    if (prefersReducedMotion())
      return
    // Perf: the transform goes on the sticker itself. A custom property on the slide
    // re-resolved the style of the whole slide subtree on every scroll frame.
    const slidesEls = el.querySelectorAll<HTMLElement>('.hl-promo')
    slidesEls.forEach((slide) => {
      const art = slide.querySelector<HTMLElement>('.hl-promo-art')
      if (art)
        art.style.transform = `translateX(${((slide.offsetLeft - el.scrollLeft) * 0.3).toFixed(1)}px) rotate(-8deg)`
    })
  }

  const dismiss = (id: PromoId) => {
    hapticSelection()
    const next = { ...readDismissed(), [id]: Date.now() }
    try {
      localStorage.setItem(STORE, JSON.stringify(next))
    }
    catch {}
    setDismissed(next)
  }

  const mouseDrag = useRef<{ x: number, left: number, moved: boolean } | null>(null)
  const dragged = useRef(false)
  function endMouseDrag(el: HTMLDivElement, clientX: number) {
    const d = mouseDrag.current
    mouseDrag.current = null
    if (!d?.moved)
      return
    dragged.current = true
    const dx = clientX - d.x
    const from = Math.round(d.left / pitch(el))
    // A short flick still moves one slide; otherwise snap to the nearest.
    const to = Math.abs(dx) > 40 ? from + (dx < 0 ? 1 : -1) : Math.round(el.scrollLeft / pitch(el))
    el.style.scrollSnapType = ''
    el.scrollTo({ left: Math.max(0, Math.min(count - 1, to)) * pitch(el), behavior: 'smooth' })
  }

  return (
    <AnimatePresence initial={false}>
      {count > 0 && (
        <m.section
          key="promo"
          aria-roledescription="carousel"
          aria-label={t('home.promo.label', 'Offers')}
          className="relative"
          exit={{ height: 0, opacity: 0, marginBottom: 0 }}
          transition={{ duration: DURATION.base, ease: EASE_IOS }}
          style={{ overflow: 'hidden' }}
        >
          <div
            ref={track}
            className={cn('hl-carousel', !onScreen && 'hl-carousel--off')}
            data-testid="promo-track"
            // Native scroll-snap only: no JS drag, no preventDefault, so a vertical
            // swipe that starts here still scrolls the page.
            onPointerDown={(e) => {
              held.current = true
              pause()
              // Desktop (owner 2026-12-04: "can't slide promo cards"): a mouse has no
              // swipe, so drag the track by hand and snap on release. Touch stays native.
              if (e.pointerType === 'mouse' && e.button === 0)
                mouseDrag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false }
            }}
            onPointerMove={(e) => {
              const d = mouseDrag.current
              if (!d)
                return
              const dx = e.clientX - d.x
              if (!d.moved && Math.abs(dx) < 5)
                return
              if (!d.moved) {
                d.moved = true
                e.currentTarget.setPointerCapture(e.pointerId)
                e.currentTarget.style.scrollSnapType = 'none'
              }
              e.currentTarget.scrollLeft = d.left - dx
            }}
            onPointerUp={(e) => {
              held.current = false
              pause()
              endMouseDrag(e.currentTarget, e.clientX)
            }}
            onClickCapture={(e) => {
              // A drag is not a tap on the slide.
              if (dragged.current) {
                e.preventDefault()
                e.stopPropagation()
                dragged.current = false
              }
            }}
            onPointerCancel={(e) => {
              held.current = false
              pause()
              endMouseDrag(e.currentTarget, mouseDrag.current?.x ?? 0)
            }}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse')
                held.current = true
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse')
                held.current = false
            }}
            onFocus={() => {
              held.current = true
            }}
            onBlur={() => {
              held.current = false
            }}
            onWheel={pause}
            onTouchStart={pause}
            onScroll={(e) => {
              const el = e.currentTarget
              const i = Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / pitch(el))))
              setIndex(prev => (prev === i ? prev : i))
              parallax(el)
            }}
          >
            {slides.map((p, i) => (
              <div key={p.id} className={cn('hl-promo', `hl-promo--${p.tone}`)} aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}>
                <span aria-hidden className="hl-promo-shine" />
                <span className="hl-promo-art" aria-hidden>
                  {/* Plays once each time its slide comes into view. */}
                  <Sticker name={p.sticker} size={96} loop="once" playKey={i === active ? plays : 0} />
                </span>
                <Tappable
                  Component="button"
                  type="button"
                  className="hl-promo-hit hl-focus-on-color absolute inset-0 flex flex-col items-start gap-2 pb-6 pl-4 pr-[112px] pt-3 text-left outline-none"
                  onPointerDown={() => hapticImpact('light')}
                  onClick={() => navigateForward(p.to)}
                >
                  <span className="hl-promo-title">{p.title}</span>
                  <span className="hl-promo-cta">
                    {p.cta}
                    <ChevronRight aria-hidden className="size-3.5 stroke-[2.6]" />
                  </span>
                </Tappable>
                <IconButton
                  mode="plain"
                  size="s"
                  aria-label={t('home.promo.dismiss', 'Hide')}
                  onClick={() => dismiss(p.id)}
                  className="!absolute right-1 top-1 !z-[5] !flex !size-9 !items-center !justify-center !rounded-full !p-0"
                >
                  <span aria-hidden className="hl-on-color flex size-6 items-center justify-center rounded-full">
                    <X className="size-3.5 stroke-[2.6]" />
                  </span>
                </IconButton>
              </div>
            ))}
          </div>
          {count > 1 && (
            <span className="hl-dots" aria-hidden data-testid="promo-dots" data-active={active}>
              {slides.map((p, i) => <span key={p.id} className={cn('hl-dot', i === active && 'hl-dot--on')} />)}
            </span>
          )}
        </m.section>
      )}
    </AnimatePresence>
  )
}
