import type { LucideIcon } from 'lucide-react'
import { ROUTES } from '@/shared/constants/routes'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticSelection, useBottomButtonsVisible } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Tabbar } from '@telegram-apps/telegram-ui'
import { Gift, LayoutGrid, ListOrdered, Wallet } from 'lucide-react'
import { useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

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
  const bottomButtons = useBottomButtonsVisible()
  const visible = !bottomButtons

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
    root.style.setProperty('--ds-tabbar-space', visible ? '76px' : '0px')
    return () => {
      root.style.setProperty('--ds-tabbar-space', '0px')
    }
  }, [visible])

  if (!visible)
    return null

  const onSelect = (path: string) => {
    const el = scroller()
    if (path === pathname) {
      el?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      return
    }
    scrollByTab.set(pathname, el?.scrollTop ?? 0)
    hapticSelection()
    navigate(path)
  }

  return (
    <>
      {/* Scroll edge: content fades out under the floating pill instead of showing through it. */}
      <div aria-hidden data-tabbar className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(var(--ds-safe-bottom)+112px)] bg-gradient-to-t from-ds-bg from-45% to-transparent" />
      <nav
        data-tabbar
        aria-label={t('tabs.label', 'Main')}
        className="fixed inset-x-0 z-40 flex justify-center px-4"
        style={{ bottom: 'calc(var(--ds-safe-bottom) + 8px)' }}
      >
        <div role="list" className="flex w-full max-w-[420px] items-stretch justify-between rounded-[28px] bg-ds-surface/90 p-1 shadow-e2 backdrop-blur-md">
          {/* Rewards needs a Telegram user: not on the plain web (spec 007). */}
          {TABS.filter(tab => isTelegramRuntime() || tab.path !== ROUTES.REFERRAL).map(({ path, icon: Icon, labelKey, label }) => {
            const active = path === pathname
            return (
              <div role="listitem" key={path} className="flex-1">
                {/* TGUI Tabbar.Item (icon + Caption, link colour when selected) inside the floating Walt pill. */}
                <Tabbar.Item
                  selected={active}
                  aria-current={active ? 'page' : undefined}
                  text={t(labelKey, label)}
                  onClick={() => onSelect(path)}
                  className={cn(
                    '!min-h-14 !w-full !gap-0.5 !rounded-3xl !p-0 outline-none [&>div]:!bg-transparent [&>div]:!p-0 focus-visible:ring-2 focus-visible:ring-ds-accent',
                    active ? '!bg-ds-accent-tint !text-ds-link-strong' : '!text-ds-text-secondary',
                  )}
                >
                  <Icon className="size-6" aria-hidden strokeWidth={active ? 2.25 : 1.75} />
                </Tabbar.Item>
              </div>
            )
          })}
        </div>
      </nav>
    </>
  )
}
