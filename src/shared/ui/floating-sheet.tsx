import type { ComponentProps, ReactNode } from 'react'
import type { PillAction } from './bottom-actions'
import { BottomButtonsScope, useBottomButtonsStore, useBottomSlot, useSuppressBottomButtons } from '@/shared/lib/telegram/bottom-buttons'
import { setChromeDimmed } from '@/shared/lib/telegram/theme'
import { cn } from '@/shared/lib/utils'
import { IconButton, Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { forwardRef, useEffect, useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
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
  /** The dialog's name, centred in the header. Leave it out when the content names it (SheetTitle). */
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

/** 44 pt round close button: a glass circle (A: sheet header close). */
export function FloatingSheetClose({ label }: { label?: string }) {
  const { t } = useTranslation()
  return (
    <Modal.Close>
      <IconButton mode="plain" size="s" aria-label={label ?? t('shared.close', 'Close')} data-testid="sheet-close" className="group !size-11 !rounded-full !p-0">
        <span className="glass--thin flex size-11 items-center justify-center rounded-full text-ds-text transition-transform group-active:scale-95">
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
 * change. "open" while any sheet is open, then "closing" until the 0.5 s close spring has ended.
 */
let openSheets = 0
let clearTimer: ReturnType<typeof setTimeout> | undefined
const CLOSE_MS = 520
function markSheet(delta: 1 | -1) {
  openSheets = Math.max(0, openSheets + delta)
  clearTimeout(clearTimer)
  const root = document.documentElement
  if (openSheets > 0) {
    root.dataset.sheet = 'open'
  }
  else if (root.dataset.sheet) {
    root.dataset.sheet = 'closing'
    clearTimer = setTimeout(() => delete root.dataset.sheet, CLOSE_MS)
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
  useSuppressBottomButtons(!!open)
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
  return (
    <Modal
      ref={ref}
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
