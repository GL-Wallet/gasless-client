import type { LucideIcon } from 'lucide-react'
import { Tabbar } from '@telegram-apps/telegram-ui'
import { Gift, LayoutGrid, ListOrdered, Wallet } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'wouter'
import { navigate } from 'wouter/use-browser-location'
import { ROUTES } from '@/shared/constants/routes'
import { prefersReducedMotion } from '@/shared/lib/motion'
import { stackTransition } from '@/shared/lib/page-stack'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { useSheetChrome } from '@/shared/lib/sheet-chrome'
import { hapticSelection, useBottomButtonsVisible } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'

interface Tab {
  path: string
  icon: LucideIcon
  labelKey: string
  label: string
}

export const TABS: Tab[] = [
  { path: ROUTES.HOME, icon: Wallet, labelKey: 'tabs.wallet', label: 'Wallet' },
  { path: ROUTES.ACTIVITY, icon: ListOrdered, labelKey: 'tabs.activity', label: 'Activity' },
  { path: ROUTES.REFERRAL, icon: Gift, labelKey: 'tabs.rewards', label: 'Rewards' },
  { path: ROUTES.APP_SETTINGS, icon: LayoutGrid, labelKey: 'tabs.more', label: 'More' },
]

export const TAB_PATHS: string[] = TABS.map(t => t.path)

/** Exactly a tab root ("/", "/activity", "/referral", "/settings"): the only screens with a bar. */
export function isTabRoot(location: string): boolean {
  let path = location.split(/[?#]/)[0].toLowerCase().replace(/\/index\.html$/, '/').replace(/\/{2,}/g, '/')
  if (path.length > 1)
    path = path.replace(/\/+$/, '')
  if (!path)
    path = '/'
  return TAB_PATHS.includes(path)
}

/**
 * Sub-routes that belong to a tab (the asset page counts as Wallet, a tx
 * detail as Activity, settings sub-pages as More).
 */
const TAB_PREFIXES: [string, string[]][] = [
  [ROUTES.ACTIVITY, [ROUTES.ACTIVITY, `${ROUTES.TRANSACTION}/`]],
  [ROUTES.REFERRAL, [ROUTES.REFERRAL]],
  [ROUTES.APP_SETTINGS, [ROUTES.APP_SETTINGS, '/settings']],
  [ROUTES.HOME, [`${ROUTES.TRANSACTIONS}/`]],
]

/**
 * The tab a location belongs to, or null. wouter matches routes
 * case-insensitively with an optional trailing slash ("/activity/" renders
 * Activity), so a strict `path === pathname` left the bar with no tab lit.
 * Strips the query, the hash, trailing slashes and "/index.html".
 */
export function tabForPath(location: string): string | null {
  let path = location.split(/[?#]/)[0].toLowerCase().replace(/\/index\.html$/, '/').replace(/\/{2,}/g, '/')
  if (path.length > 1)
    path = path.replace(/\/+$/, '')
  if (!path)
    path = '/'
  if (path === ROUTES.HOME)
    return ROUTES.HOME
  for (const [tab, prefixes] of TAB_PREFIXES) {
    if (prefixes.some(p => path === p || path.startsWith(p.endsWith('/') ? p : `${p}/`)))
      return tab
  }
  return null
}

// Each tab keeps its scroll position (module scope: survives the page unmount).
const scrollByTab = new Map<string, number>()

function scroller(): HTMLElement | null {
  return document.getElementById('root')
}

/**
 * Bottom tab bar (Telegram Wallet pattern). Rendered by the four tab root pages
 * only, so it never appears on flow screens, onboarding or the passcode screen.
 * It also hides while Telegram's MainButton/SecondaryButton is visible.
 * Switching is instant (no transition) with a selection haptic. Tapping the
 * active tab scrolls to the top.
 */
export function TabBar() {
  const { t } = useTranslation()
  const [pathname] = useLocation()
  // The tapped tab lights up in the next frame (perf: tap response); the route, which
  // renders the whole next page, follows right after that frame is painted.
  const [pending, setPending] = useState<{ tab: string, from: string } | null>(null)
  const routeTab = tabForPath(pathname)
  const activeTab = pending && pending.from === pathname ? pending.tab : routeTab
  // The queued tab switch (one frame, so the highlight paints first); cancelled on unmount.
  const queuedSwitch = useRef<{ raf: number, timeout?: number } | null>(null)
  useEffect(() => () => {
    const q = queuedSwitch.current
    if (q) {
      cancelAnimationFrame(q.raf)
      window.clearTimeout(q.timeout)
    }
  }, [])
  const bottomButtons = useBottomButtonsVisible()
  const visible = !bottomButtons
  // A sheet (or its close spring) is on screen: the bar steps under the scrim and
  // leaves the accessibility tree. It stays mounted, so --ds-tabbar-space never jumps.
  const aside = useSheetChrome() !== 'none'
  const navRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    // `inert` (not only opacity) so it is neither tappable nor focusable while away;
    // visibility flips only after the fade-out has finished (globals.css).
    if (navRef.current)
      navRef.current.inert = aside
  }, [aside, visible])

  // Restore this tab's scroll position; reserve space for the bar under the content.
  useLayoutEffect(() => {
    const el = scroller()
    if (!el)
      return
    el.scrollTop = scrollByTab.get(pathname) ?? 0
    // Remember the position as it changes, so Home -> asset -> Back lands where it was.
    const save = () => scrollByTab.set(pathname, el.scrollTop)
    el.addEventListener('scroll', save, { passive: true })
    return () => el.removeEventListener('scroll', save)
  }, [pathname])

  useLayoutEffect(() => {
    const root = document.documentElement
    // MainLayout pads the page by safe area + 24 + this: 60 (bar) + 8 (its lift) + 16
    // of air = safe area + 84, so the last row clears the floating bar.
    root.style.setProperty('--ds-tabbar-space', visible ? '60px' : '0px')
    return () => {
      root.style.setProperty('--ds-tabbar-space', '0px')
    }
  }, [visible])

  if (!visible)
    return null

  const onSelect = (path: string) => {
    const el = scroller()
    // A switch is already on its way: one tap, one navigation.
    if (queuedSwitch.current)
      return
    if (path === routeTab) {
      el?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      return
    }
    scrollByTab.set(pathname, el?.scrollTop ?? 0)
    hapticSelection()
    setPending({ tab: path, from: pathname })
    // Tabs crossfade (150 ms), never slide: the stack push is for pages within a tab.

    const q: { raf: number, timeout?: number } = { raf: 0 }
    q.raf = requestAnimationFrame(() => {
      q.timeout = window.setTimeout(() => {
        queuedSwitch.current = null
        // eslint-disable-next-line react-dom/no-flush-sync
        stackTransition('fade', () => flushSync(() => navigate(path)))
      }, 0)
    })
    queuedSwitch.current = q
  }

  return (
    <nav
      ref={navRef}
      data-tabbar
      data-aside={aside || undefined}
      aria-label={t('tabs.label', 'Main')}
      aria-hidden={aside || undefined}
      // Below the sheet's scrim and sheet (z 3, glass.css): even a compositor frame
      // that lands before the fade-out starts can never paint the bar over them.
      className="pointer-events-none fixed inset-x-0 z-[2] flex justify-center px-4"
      style={{ bottom: 'calc(var(--ds-safe-bottom) + 8px)' }}
    >
      {/* A floating glass capsule (GLASS-AND-LIFE A): 60 tall, radius 30. Each cell pads 4,
          so the active pill (52 tall, radius 26, cell width - 8) sits 4 in from the rim. */}
      <div role="list" className="glass pointer-events-auto flex h-[60px] w-full max-w-[420px] items-stretch justify-between rounded-pill py-1">
        {/* Rewards needs a Telegram user: not on the plain web (spec 007). */}
        {TABS.filter(tab => isTelegramRuntime() || tab.path !== ROUTES.REFERRAL).map(({ path, icon: Icon, labelKey, label }) => {
          const active = path === activeTab
          return (
            <div role="listitem" key={path} className="flex-1 px-1">
              {/* TGUI Tabbar.Item (icon + Caption, link colour when selected) inside the floating Walt pill. */}
              <Tabbar.Item
                selected={active}
                aria-current={active ? 'page' : undefined}
                text={t(labelKey, label)}
                onClick={() => onSelect(path)}
                className={cn(
                  '!h-[52px] !min-h-0 !w-full !gap-0.5 !p-0 outline-none [&>div]:!bg-transparent [&>div]:!p-0 focus-visible:ring-2 focus-visible:ring-ds-accent',
                  active ? 'ds-tab-active !text-ds-link-strong' : 'ds-tab-idle',
                )}
              >
                <Icon className="size-6" aria-hidden strokeWidth={active ? 2.25 : 1.75} />
              </Tabbar.Item>
            </div>
          )
        })}
      </div>
    </nav>
  )
}
