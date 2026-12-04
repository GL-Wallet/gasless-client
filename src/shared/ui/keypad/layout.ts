import type { CSSProperties } from 'react'

/**
 * Height of a keypad screen: Telegram's stable viewport (the visible webview,
 * kept fresh by `refreshViewportOnResize`) minus MainLayout's padding
 * (safe top + content safe top + 12, safe bottom + 24). Plain web: 100dvh.
 * The screen is a flex column: content (flex-1, centres or scrolls), the CTA,
 * then the keypad docked to the bottom edge.
 */
export const KEYPAD_SCREEN_HEIGHT = 'calc(var(--tg-viewport-stable-height, 100dvh) - var(--ds-safe-top) - var(--ds-content-safe-top) - var(--ds-safe-bottom) - 36px)'

/**
 * The amount keypad's wrapper: full-bleed (MainLayout's 16 pt sides) and down
 * through MainLayout's bottom padding, so its surface reaches the bottom edge.
 */
export const KEYPAD_DOCK_STYLE: CSSProperties = {
  marginLeft: '-1rem',
  marginRight: '-1rem',
  marginBottom: 'calc(-24px - var(--ds-safe-bottom))',
  flexShrink: 0,
}

/** Inner bottom padding of the amount keypad: the home indicator (34 pt) or the real safe area. */
export const KEYPAD_SAFE_PADDING: CSSProperties = { paddingBottom: 'max(var(--ds-safe-bottom), 34px)' }
