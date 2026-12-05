import type { ReactNode } from 'react'
import type { BottomButtonParams } from '@/shared/lib/telegram/bottom-buttons'
import { Button } from '@telegram-apps/telegram-ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { pageBottomButtons, useBottomButtonsSuppressed, useBottomSlot } from '@/shared/lib/telegram/bottom-buttons'
import { hapticImpact } from '@/shared/lib/telegram/haptics'
import { cn } from '@/shared/lib/utils'

export interface PillAction {
  label: ReactNode
  onClick: () => void
  /** Spinner inside the pill; taps are ignored. */
  loading?: boolean
  /** Neutral grey pill with a hint label; taps are ignored. */
  disabled?: boolean
  /** Tap haptic. Default 'light'; 'medium' for commits such as Confirm and send. */
  haptic?: 'light' | 'medium'
}

/**
 * Taps this soon after the primary label changed are ignored (U6): "Send" and
 * "Sign" can share one pill, so a quick double tap must not sign before the user
 * read the new label. The first label on screen is tappable at once.
 */
const RELABEL_COOLDOWN_MS = 400

export function toPillAction(p: BottomButtonParams | null | undefined): PillAction | null {
  return p ? { label: p.text, onClick: p.onClick, loading: p.loading, disabled: p.enabled === false, haptic: p.haptic } : null
}

function usePress(action: PillAction | null | undefined, guardRelabel: boolean) {
  const label = typeof action?.label === 'string' ? action.label : undefined
  const changedAt = useRef(0)
  const prev = useRef(label)
  useEffect(() => {
    if (guardRelabel && prev.current !== undefined && prev.current !== label)
      changedAt.current = Date.now()
    prev.current = label
  }, [label, guardRelabel])
  return () => {
    if (!action || action.loading || action.disabled)
      return
    if (Date.now() - changedAt.current < RELABEL_COOLDOWN_MS)
      return
    hapticImpact(action.haptic ?? 'light')
    action.onClick()
  }
}

/**
 * The CTA pair (owner: every button a full pill): a 56 pt filled primary pill and
 * an optional tinted secondary pill under it, 8 apart. Used by <BottomActions />
 * and inside FloatingSheet.
 */
export function PillActions({ primary, secondary, className }: { primary?: PillAction | null, secondary?: PillAction | null, className?: string }) {
  const pressPrimary = usePress(primary, true)
  const pressSecondary = usePress(secondary, false)
  if (!primary && !secondary)
    return null
  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      {primary && (
        <Button
          mode="filled"
          size="l"
          stretched
          loading={primary.loading}
          aria-disabled={primary.disabled || undefined}
          data-bottom-action="main"
          data-active={!primary.disabled && !primary.loading ? 'true' : 'false'}
          className={cn('ds-cta-pill', primary.disabled && 'ds-cta-pill--off')}
          onClick={pressPrimary}
        >
          {primary.label}
        </Button>
      )}
      {secondary && (
        <Button
          mode="bezeled"
          size="l"
          stretched
          loading={secondary.loading}
          aria-disabled={secondary.disabled || undefined}
          data-bottom-action="secondary"
          data-active={!secondary.disabled && !secondary.loading ? 'true' : 'false'}
          className={cn('ds-cta-pill ds-cta-pill--tinted', secondary.disabled && 'ds-cta-pill--off')}
          onClick={pressSecondary}
        >
          {secondary.label}
        </Button>
      )}
    </div>
  )
}

/** Keyboard height from visualViewport, so the bar rises above the keyboard. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv)
      return
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return inset
}

/**
 * The page's bottom action bar (replaces Telegram's MainButton/SecondaryButton
 * app-wide): fixed at the bottom over a soft fade of the page colour, above the
 * safe area and the keyboard. Screens drive it through useMainButton /
 * useSecondaryButton (shared/lib/telegram). It steps aside while a sheet is open.
 * Mounted once, inside AppRoot.
 */
export function BottomActions() {
  const main = useBottomSlot(pageBottomButtons, 'main')
  const secondary = useBottomSlot(pageBottomButtons, 'secondary')
  const suppressed = useBottomButtonsSuppressed()
  const keyboard = useKeyboardInset()
  const visible = !suppressed && (!!main || !!secondary)
  const bar = useRef<HTMLDivElement>(null)

  // Reserve the bar's height under the page content.
  useLayoutEffect(() => {
    const root = document.documentElement
    const h = visible ? (bar.current?.offsetHeight ?? 0) : 0
    root.style.setProperty('--ds-bottom-actions-space', `${h}px`)
  }, [visible, main, secondary])

  if (!visible)
    return null
  return (
    <div
      ref={bar}
      className="ds-bottom-actions"
      style={{ bottom: keyboard > 0 ? `${keyboard}px` : undefined }}
      data-testid="bottom-actions"
    >
      <PillActions primary={toPillAction(main)} secondary={toPillAction(secondary)} className="mx-auto max-w-[480px]" />
    </div>
  )
}
