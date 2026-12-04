/**
 * Appearance setting (More ▸ General settings ▸ Appearance): System follows
 * Telegram (themeParams / colorScheme, live on themeChanged), Light and Dark
 * override it with Telegram iOS's own palettes. Stored in CloudStorage, mirrored
 * in localStorage under APPEARANCE_KEY so index.html's pre-JS splash and the
 * first render read it synchronously (no flash).
 *
 * No React here: the dev Telegram mock (src/dev/telegram-env.ts) imports the
 * palettes before anything else.
 */

export type Appearance = 'system' | 'light' | 'dark'
export type ColorScheme = 'light' | 'dark'

/** localStorage key; index.html reads the same key (keep in sync). */
export const APPEARANCE_KEY = 'gasless-appearance'
/** CloudStorage key (Telegram keys: [A-Za-z0-9_-]). */
export const APPEARANCE_CLOUD_KEY = 'appearance'

export const APPEARANCES: readonly Appearance[] = ['system', 'light', 'dark']

export type TelegramPalette = Record<
  | 'bg_color'
  | 'text_color'
  | 'hint_color'
  | 'button_color'
  | 'button_text_color'
  | 'secondary_bg_color'
  | 'section_bg_color'
  | 'section_separator_color'
  | 'section_header_text_color'
  | 'subtitle_text_color'
  | 'destructive_text_color'
  | 'accent_text_color'
  | 'link_color'
  | 'header_bg_color'
  | 'bottom_bar_bg_color',
  `#${string}`
>

/** Telegram iOS theme params, light (grey page, white cards) and dark (page black, cards one step lighter). */
export const TELEGRAM_IOS_PALETTE: Record<ColorScheme, TelegramPalette> = {
  light: { bg_color: '#ffffff', text_color: '#000000', hint_color: '#8e8e93', button_color: '#007aff', button_text_color: '#ffffff', secondary_bg_color: '#efeff4', section_bg_color: '#ffffff', section_separator_color: '#c8c7cc', section_header_text_color: '#6d6d72', subtitle_text_color: '#8e8e93', destructive_text_color: '#ff3b30', accent_text_color: '#007aff', link_color: '#007aff', header_bg_color: '#efeff4', bottom_bar_bg_color: '#efeff4' },
  dark: { bg_color: '#000000', text_color: '#ffffff', hint_color: '#8d8e93', button_color: '#3e88f7', button_text_color: '#ffffff', secondary_bg_color: '#000000', section_bg_color: '#1c1c1d', section_separator_color: '#3d3d40', section_header_text_color: '#8d8e93', subtitle_text_color: '#98989e', destructive_text_color: '#eb5545', accent_text_color: '#3e88f7', link_color: '#3e88f7', header_bg_color: '#000000', bottom_bar_bg_color: '#000000' },
}

export function isAppearance(value: unknown): value is Appearance {
  return typeof value === 'string' && (APPEARANCES as readonly string[]).includes(value)
}

/**
 * The colour scheme to render. System: Telegram's scheme, or the OS one outside
 * Telegram. Light / Dark: the choice, whatever Telegram says.
 */
export function resolveColorScheme(choice: Appearance, telegram: ColorScheme | undefined, os: ColorScheme): ColorScheme {
  if (choice === 'light' || choice === 'dark')
    return choice
  return telegram ?? os
}

/** The palette that overrides Telegram's theme, or null to follow it. */
export function overridePalette(choice: Appearance): TelegramPalette | null {
  return choice === 'system' ? null : TELEGRAM_IOS_PALETTE[choice]
}

export function readStoredAppearance(): Appearance {
  try {
    const v = localStorage.getItem(APPEARANCE_KEY)
    return isAppearance(v) ? v : 'system'
  }
  catch {
    return 'system'
  }
}

export function writeStoredAppearance(choice: Appearance) {
  try {
    if (choice === 'system')
      localStorage.removeItem(APPEARANCE_KEY)
    else
      localStorage.setItem(APPEARANCE_KEY, choice)
  }
  catch {
    // Storage unavailable: the choice lasts for this session only.
  }
}

const STYLE_ID = 'gasless-appearance'

/**
 * Overrides Telegram's --tg-theme-* CSS vars (bound inline on <html> by
 * themeParams.bindCssVars) with the palette: a stylesheet !important beats an
 * inline normal declaration. Every token (tokens.css) and TGUI's --tgui--*
 * read these vars, so the whole app follows. Null removes the override.
 */
export function applyPaletteOverride(palette: TelegramPalette | null) {
  const existing = document.getElementById(STYLE_ID)
  if (!palette) {
    existing?.remove()
    return
  }
  const css = Object.entries(palette)
    .map(([k, v]) => `--tg-theme-${k.replace(/_/g, '-')}:${v}!important;`)
    .join('')
  const style = existing ?? Object.assign(document.createElement('style'), { id: STYLE_ID })
  style.textContent = `:root{${css}}`
  if (!existing)
    document.head.appendChild(style)
}
