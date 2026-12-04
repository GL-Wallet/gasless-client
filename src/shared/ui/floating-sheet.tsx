import type { ComponentProps, ReactNode } from 'react'
import type { PillAction } from './bottom-actions'
import { BottomButtonsScope, useBottomButtonsStore, useBottomSlot, useSuppressBottomButtons } from '@/shared/lib/telegram/bottom-buttons'
import { setChromeDimmed } from '@/shared/lib/telegram/theme'
import { cn } from '@/shared/lib/utils'
import { IconButton, Modal } from '@telegram-apps/telegram-ui'
import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { X } from 'lucide-react'
import { forwardRef, useEffect } from 'react'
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

export const FloatingSheet = forwardRef<HTMLDivElement, FloatingSheetProps>(({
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
