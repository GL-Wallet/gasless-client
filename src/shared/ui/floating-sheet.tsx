import type { ComponentProps, ReactNode } from 'react'
import type { PillAction } from './bottom-actions'
import { IconButton, Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { setSheetChrome, useSheetChrome } from '@/shared/lib/sheet-chrome'
import { BottomButtonsScope, useBottomButtonsStore, useBottomSlot, useSuppressBottomButtons } from '@/shared/lib/telegram/bottom-buttons'
import { setChromeDimmed } from '@/shared/lib/telegram/theme'
import { cn } from '@/shared/lib/utils'
import { PillActions, toPillAction } from './bottom-actions'

/**
 * The one sheet of the app (GLASS-AND-LIFE H, Sendy reference): a TGUI Modal that
 * floats 10 pt in from the screen sides and bottom (above the safe area), every
 * corner rounded 40, a grabber, a centred 20 pt title and a 44 pt glass close
 * button. It springs in from the bottom and swipes down to close (vaul). The page
 * behind dims and the ambient gradient shifts hue (floating-sheet in glass.css).
 * While ANY sheet is open the screen's MainButton/SecondaryButton step aside
 * (owner: the native button outside a floating sheet looks broken). A sheet's
 * own primary action goes INSIDE it: pass `actions`, or call useMainButton /
 * useSecondaryButton from the sheet's content (they register in the sheet's
 * scope). Drawn as the shared 56 pt pills, pinned to the sheet bottom.
 * check-kit bans other sheets.
 */
export type SheetAction = PillAction

export interface FloatingSheetProps extends Omit<ComponentProps<typeof Modal>, 'overlayComponent' | 'header' | 'title'> {
  /**
   * The dialog's name, centred in the header (also the sheet's accessible name).
   * Required in practice: a sheet with no `title` must render a `SheetTitle` in its
   * content, otherwise `role=dialog` is unnamed (the kit warns in dev).
   */
  title?: ReactNode
  /** Keep the title for screen readers only. */
  titleHidden?: boolean
  /** Extra controls left of the close button. */
  after?: ReactNode
  /** No close button (a sheet that cannot be dismissed right now). */
  hideClose?: boolean
  /** The sheet's own actions, pinned to its bottom (instead of the MainButton). */
  actions?: { primary?: SheetAction | null, secondary?: SheetAction | null }
  closeLabel?: string
}

/** Scrim: black 40% (dark) / 25% (light), leading the sheet's spring. */
export const FloatingSheetScrim = forwardRef<HTMLDivElement>((_, ref) => (
  <Modal.Overlay ref={ref} className="ds-floating-scrim" />
))
FloatingSheetScrim.displayName = 'FloatingSheetScrim'

/**
 * 44 pt round close button: a glass circle (GLASS-AND-LIFE A: sheet header close).
 * Both classes are needed: `.glass` is what applies the backdrop blur, `.glass--thin`
 * only re-tints it (12 px) and drops the shadow. With `glass--thin` alone the circle
 * was a flat translucent disc with no frost (checked: `backdrop-filter: none` on the
 * live sheet), while the spec's ✕ is glass--thin over the sheet.
 */
export function FloatingSheetClose({ label }: { label?: string }) {
  const { t } = useTranslation()
  return (
    <Modal.Close>
      <IconButton mode="plain" size="s" aria-label={label ?? t('shared.close', 'Close')} data-testid="sheet-close" className="group !size-11 !rounded-full !p-0">
        <span className="glass glass--thin flex size-11 items-center justify-center rounded-full text-ds-text transition-transform group-active:scale-95">
          <X className="size-5" strokeWidth={2.4} aria-hidden />
        </span>
      </IconButton>
    </Modal.Close>
  )
}

function FloatingSheetHeader({ title, titleHidden, after, hideClose, closeLabel }: Pick<FloatingSheetProps, 'title' | 'titleHidden' | 'after' | 'hideClose' | 'closeLabel'>) {
  const named = title != null && title !== false
  return (
    <header className={cn('ds-floating-sheet__header', (!named || titleHidden) && 'ds-floating-sheet__header--bare')}>
      <span aria-hidden className="ds-floating-sheet__grabber" />
      {named && (
        <Drawer.Title className={cn('ds-floating-sheet__title', titleHidden && 'sr-only')}>{title}</Drawer.Title>
      )}
      {(after || !hideClose) && (
        <div className="ds-floating-sheet__actions">
          {after}
          {!hideClose && <FloatingSheetClose label={closeLabel} />}
        </div>
      )}
    </header>
  )
}

/**
 * Open sheets on screen, mirrored to `html[data-sheet]` (perf): the tab bar steps aside
 * and the ambient hue shifts through that attribute instead of `body:has([vaul-drawer])`
 * / `html:has(...)`, which made the browser re-match the whole document on every DOM
 * change. "open" while any sheet is open, then "closing" until the 300 ms close (vaul
 * drops the drawer at 300 ms).
 * The same lifecycle is mirrored to the sheet-chrome store so the tab bar can go inert
 * (not just invisible) in the same commit.
 */
let openSheets = 0
let clearTimer: ReturnType<typeof setTimeout> | undefined
// Vaul drops the drawer's DOM 300 ms after close, and the sink has faded it out by
// 260 ms; the bar starts its way back at 300 ms so it rises out of the tray's last
// frame instead of leaving a hole under a gone sheet.
const CLOSE_MS = 300
function markSheet(delta: 1 | -1) {
  openSheets = Math.max(0, openSheets + delta)
  clearTimeout(clearTimer)
  const root = document.documentElement
  if (openSheets > 0) {
    root.dataset.sheet = 'open'
    setSheetChrome('open')
  }
  else if (root.dataset.sheet) {
    root.dataset.sheet = 'closing'
    setSheetChrome('closing')
    clearTimer = setTimeout(() => {
      delete root.dataset.sheet
      setSheetChrome('none')
    }, CLOSE_MS)
  }
}

/**
 * Safety net for vaul's release (owner bug: "the tray gets stuck halfway"): vaul skips
 * both the close and the reset when it cannot read a swipe amount on release, which
 * leaves its last drag transform inline. A sheet that is open, not dragging and still
 * offset after a release springs back to its open position.
 */
function unstickAfterRelease() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const check = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      for (const el of document.querySelectorAll<HTMLElement>('.ds-floating-sheet[vaul-drawer-visible="true"]:not(.vaul-dragging)')) {
        const inline = el.style.transform
        if (el.dataset.state === 'open' && el.style.transition === 'none' && inline && !/translate3d\(0(?:px)?, 0(?:px)?, 0(?:px)?\)/.test(inline)) {
          el.style.transition = ''
          el.style.transform = 'translate3d(0, 0, 0)'
        }
      }
    }, 80)
  }
  document.addEventListener('pointerup', check, true)
  document.addEventListener('pointercancel', check, true)
  document.addEventListener('touchend', check, true)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('pointerup', check, true)
    document.removeEventListener('pointercancel', check, true)
    document.removeEventListener('touchend', check, true)
  }
}

const FloatingSheetImpl = forwardRef<HTMLDivElement, FloatingSheetProps>(({
  title,
  titleHidden,
  after,
  hideClose,
  actions,
  closeLabel,
  className,
  open,
  children,
  ...modal
}, ref) => {
  /**
   * The page's bottom pills leave for the whole sheet lifecycle, close spring
   * included. They are `position: fixed; z-index: 40` (glass.css) and the sheet
   * layer is z 3, so re-mounting them the moment `open` flips false would paint
   * the page's CTA ("Done", "Sign and send") over the sheet while it is still
   * sinking. `useSheetChrome` is the same "open → closing → none" clock the tab
   * bar uses (300 ms, CLOSE_MS below), so both pieces of chrome come back
   * together, after the last frame of the sheet.
   */
  const chrome = useSheetChrome()
  useSuppressBottomButtons(!!open || chrome !== 'none')
  useDimChrome(!!open)
  useLayoutEffect(() => {
    if (!open)
      return
    markSheet(1)
    return () => markSheet(-1)
  }, [open])
  useEffect(() => {
    if (!open)
      return
    return unstickAfterRelease()
  }, [open])
  const scope = useBottomButtonsStore()
  const scopedMain = useBottomSlot(scope, 'main')
  const scopedSecondary = useBottomSlot(scope, 'secondary')
  const primary = actions?.primary ?? toPillAction(scopedMain)
  const secondary = actions?.secondary ?? toPillAction(scopedSecondary)
  const drawerRef = useRef<HTMLDivElement | null>(null)
  /**
   * Rule: every sheet is named for screen readers (a `title`, or a `SheetTitle`
   * rendered in the content — both become vaul's Drawer.Title, which is what sets
   * `aria-labelledby` on the dialog). A sheet opened without either leaves
   * `role=dialog` unnamed and Radix warns. Screens that forget it are easy to miss
   * by eye, so the kit says so in dev, once per open.
   */
  useEffect(() => {
    if (!open || !import.meta.env.DEV)
      return
    const frame = requestAnimationFrame(() => {
      const el = drawerRef.current
      if (!el)
        return
      if (!el.getAttribute('aria-labelledby') && !el.getAttribute('aria-label')) {
        console.warn(
          '[FloatingSheet] this sheet has no accessible name. Pass `title` (hidden with `titleHidden` when the content shows its own), or render <SheetTitle> in the sheet content.',
          el,
        )
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [open])
  /**
   * The sink starts from where the sheet is right now (glass.css,
   * ds-floating-sheet--leaving): a close that lands mid-rise would otherwise jump
   * to the fully-open pose and then sink. Reading the live opacity/offset keeps
   * the exit continuous. The class is added here rather than in className so it
   * lands AFTER the read — applied first, the read would return the sink's own
   * start values.
   */
  useLayoutEffect(() => {
    const el = drawerRef.current
    if (!el)
      return
    if (open) {
      el.classList.remove('ds-floating-sheet--leaving')
      return
    }
    const style = getComputedStyle(el)
    const opacity = Number.parseFloat(style.opacity)
    const offsetY = Number.parseFloat(style.translate.split(' ')[1] ?? '')
    if (Number.isFinite(opacity))
      el.style.setProperty('--ds-sink-op', `${opacity}`)
    if (Number.isFinite(offsetY))
      el.style.setProperty('--ds-sink-y', `${offsetY}px`)
    el.classList.add('ds-floating-sheet--leaving')
  }, [open])
  const setDrawer = useCallback((node: HTMLDivElement | null) => {
    drawerRef.current = node
    if (typeof ref === 'function')
      ref(node)
    else if (ref)
      ref.current = node
  }, [ref])
  return (
    <Modal
      ref={setDrawer}
      open={open}
      {...modal}
      className={cn('ds-floating-sheet', className)}
      overlayComponent={<FloatingSheetScrim />}
      header={<FloatingSheetHeader title={title} titleHidden={titleHidden} after={after} hideClose={hideClose} closeLabel={closeLabel} />}
    >
      <BottomButtonsScope store={scope}>{children}</BottomButtonsScope>
      {(primary || secondary) && (
        <div className="ds-floating-sheet__actions-bar" data-testid="sheet-actions">
          <PillActions primary={primary} secondary={secondary} />
        </div>
      )}
    </Modal>
  )
})
FloatingSheetImpl.displayName = 'FloatingSheetImpl'

/**
 * Mounted on the first open only (perf): a closed sheet renders nothing, so lists with a
 * sheet per row (long-press actions) and pages with several sheets no longer render the
 * whole Modal/Drawer tree for every closed one. Once opened it stays mounted, so the close
 * spring plays and the next open is instant.
 */
export const FloatingSheet = forwardRef<HTMLDivElement, FloatingSheetProps>((props, ref) => {
  const [mounted, setMounted] = useState(!!props.open)
  if (props.open && !mounted)
    setMounted(true)
  if (!mounted)
    return null
  return <FloatingSheetImpl ref={ref} {...props} />
})
FloatingSheet.displayName = 'FloatingSheet'

/** Closes the enclosing FloatingSheet (wrap a button with it). */
export const SheetClose = Modal.Close

/** The sheet's accessible description (Radix Dialog.Description via vaul). */
export const SheetDescription = Drawer.Description

/** Tints Telegram's header and bottom bar like the scrim while the sheet is open. */
function useDimChrome(open: boolean) {
  useEffect(() => {
    if (!open)
      return
    setChromeDimmed(true)
    return () => setChromeDimmed(false)
  }, [open])
}
