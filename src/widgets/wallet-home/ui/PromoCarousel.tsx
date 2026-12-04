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
import { useEffect, useRef, useState } from 'react'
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

  // Auto-advance (spec C): 5 s, paused for 5 s after any touch, off under reduced motion.
  useEffect(() => {
    if (count < 2 || prefersReducedMotion())
      return
    const id = window.setInterval(() => {
      const el = track.current
      if (!el || document.hidden || Date.now() < pausedUntil.current)
        return
      const next = (Math.round(el.scrollLeft / (el.clientWidth + 8)) + 1) % count
      el.scrollTo({ left: next * (el.clientWidth + 8), behavior: 'smooth' })
    }, AUTO_MS)
    return () => window.clearInterval(id)
  }, [count])

  const dismiss = (id: PromoId) => {
    hapticSelection()
    const next = { ...readDismissed(), [id]: Date.now() }
    try {
      localStorage.setItem(STORE, JSON.stringify(next))
    }
    catch {}
    setDismissed(next)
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
            className="hl-carousel"
            onPointerDown={() => {
              pausedUntil.current = Date.now() + AUTO_MS
            }}
            onScroll={(e) => {
              const el = e.currentTarget
              const i = Math.round(el.scrollLeft / (el.clientWidth + 8))
              if (i !== active)
                setIndex(i)
            }}
          >
            {slides.map((p, i) => (
              <div key={p.id} className={cn('hl-promo', `hl-promo--${p.tone}`)} aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}>
                <Tappable
                  Component="button"
                  type="button"
                  className="absolute inset-0 flex flex-col items-start justify-center gap-1 pb-3 pl-4 pr-[124px] text-left outline-none hl-focus-on-color"
                  onClick={() => {
                    hapticImpact('light')
                    navigateForward(p.to)
                  }}
                >
                  <span className="hl-promo-title">{p.title}</span>
                  <span className="hl-promo-sub inline-flex items-center">
                    {p.cta}
                    <ChevronRight aria-hidden className="size-4" />
                  </span>
                </Tappable>
                <span className="hl-promo-art" aria-hidden>
                  <Sticker name={p.sticker} size={84} loop="once" />
                </span>
                <IconButton
                  mode="plain"
                  size="s"
                  aria-label={t('home.promo.dismiss', 'Hide')}
                  onClick={() => dismiss(p.id)}
                  className="!absolute right-1 top-1 !flex !size-9 !items-center !justify-center !rounded-full !p-0"
                >
                  <span aria-hidden className="hl-on-color flex size-6 items-center justify-center rounded-full">
                    <X className="size-3.5 stroke-[2.6]" />
                  </span>
                </IconButton>
              </div>
            ))}
          </div>
          {count > 1 && (
            <span className="hl-dots" aria-hidden>
              {slides.map((p, i) => <span key={p.id} className={cn('hl-dot', i === active && 'hl-dot--on')} />)}
            </span>
          )}
        </m.section>
      )}
    </AnimatePresence>
  )
}
