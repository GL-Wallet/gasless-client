/** @type {import('tailwindcss').Config} */

/** Colour from a CSS variable holding a full colour (hex, rgb, color-mix). */
function c(name) {
  return `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`
}

export const darkMode = ['class']
export const content = [
  './pages/**/*.{ts,tsx}',
  './components/**/*.{ts,tsx}',
  './app/**/*.{ts,tsx}',
  './src/**/*.{ts,tsx}',
]
export const prefix = ''
export const theme = {
  container: {
    center: true,
    padding: '2rem',
    screens: {
      '2xl': '1400px',
    },
  },
  extend: {
    // Every colour is a CSS variable (spec 005, src/app/_styles/tokens.css).
    // color-mix keeps Tailwind opacity modifiers (bg-card/40) working on full colours.
    colors: {
      border: c('--border'),
      input: c('--input'),
      ring: c('--ring'),
      background: c('--background'),
      foreground: c('--foreground'),
      primary: { DEFAULT: c('--primary'), foreground: c('--primary-foreground') },
      secondary: { DEFAULT: c('--secondary'), foreground: c('--secondary-foreground') },
      destructive: { DEFAULT: c('--destructive'), foreground: c('--destructive-foreground') },
      muted: { DEFAULT: c('--muted'), foreground: c('--muted-foreground') },
      accent: { DEFAULT: c('--accent'), foreground: c('--accent-foreground') },
      popover: { DEFAULT: c('--popover'), foreground: c('--popover-foreground') },
      card: { DEFAULT: c('--card'), foreground: c('--card-foreground') },
      // Telegram palette under its Telegram names. Mapped onto the --ds-* tokens
      // (tokens.css, :root), not onto TGUI's --tgui--* variables: those exist only
      // inside AppRoot, so portals to <body> (vaul drawers, toasts) lost them.
      tg: {
        'text': c('--ds-text'),
        'hint': c('--ds-hint'),
        'subtitle': c('--ds-text-secondary'),
        'link': c('--ds-link'),
        'accent': c('--ds-accent'),
        'button': c('--ds-accent'),
        'button-text': c('--ds-on-accent'),
        'destructive': c('--ds-destructive'),
        'secondary-fill': c('--ds-fill'),
        'section': c('--ds-surface'),
        'secondary-bg': c('--ds-bg'),
        'bg': c('--ds-plain-bg'),
      },
      ds: {
        'bg': c('--ds-bg'),
        'surface': c('--ds-surface'),
        'text': c('--ds-text'),
        'text-secondary': c('--ds-text-secondary'),
        'text-tertiary': c('--ds-text-tertiary'),
        'hint': c('--ds-hint'),
        'key': c('--ds-key'),
        'key-pressed': c('--ds-key-pressed'),
        'section-header': c('--ds-section-header'),
        'accent': c('--ds-accent'),
        'on-accent': c('--ds-on-accent'),
        'accent-tint': c('--ds-accent-tint'),
        'hero': c('--ds-hero'),
        'hero-top': c('--ds-hero-top'),
        'on-hero': c('--ds-on-hero'),
        'link': c('--ds-link'),
        'link-strong': c('--ds-link-strong'),
        'destructive': c('--ds-destructive'),
        'plain-bg': c('--ds-plain-bg'),
        'separator': c('--ds-separator'),
        'fill': c('--ds-fill'),
        'fill-strong': c('--ds-fill-strong'),
        'fill-solid': 'var(--ds-fill-solid)',
        'success': c('--ds-success'),
        'success-bg': c('--ds-success-bg'),
        'success-fill': c('--ds-success-fill'),
        'warning': c('--ds-warning'),
        'warning-bg': c('--ds-warning-bg'),
        'danger': c('--ds-danger'),
        'danger-bg': c('--ds-danger-bg'),
        'danger-solid': c('--ds-danger-solid'),
        'tile': {
          red: c('--ds-tile-red'),
          orange: c('--ds-tile-orange'),
          yellow: c('--ds-tile-yellow'),
          green: c('--ds-tile-green'),
          teal: c('--ds-tile-teal'),
          blue: c('--ds-tile-blue'),
          indigo: c('--ds-tile-indigo'),
          purple: c('--ds-tile-purple'),
          gray: c('--ds-tile-gray'),
        },
        'keypad-panel': 'var(--ds-keypad-panel)',
        'keypad-key': 'var(--ds-keypad-key)',
        'keypad-key-pressed': 'var(--ds-keypad-key-pressed)',
        'pin-key': 'var(--ds-pin-key)',
        'pin-key-pressed': 'var(--ds-pin-key-pressed)',
        'scrim': 'var(--ds-scrim)',
      },
    },
    // iOS-style type ramp: [size, { lineHeight, letterSpacing, fontWeight }].
    fontSize: {
      // Amount hero (Walt ref-08: ~46 pt bold digits, 34 pt ticker). Steps down for long numbers.
      'amount': ['3rem', { lineHeight: '3.5rem', letterSpacing: '-0.02em', fontWeight: '700' }],
      'amount-m': ['2.5rem', { lineHeight: '3.5rem', letterSpacing: '-0.02em', fontWeight: '700' }],
      'amount-s': ['2rem', { lineHeight: '3.5rem', letterSpacing: '-0.01em', fontWeight: '700' }],
      'amount-unit': ['2.125rem', { lineHeight: '3.5rem', letterSpacing: '-0.01em', fontWeight: '700' }],
      // Review sheet hero (Walt display amount: 44 pt, unit at 0.7x).
      'amount-review': ['2.75rem', { lineHeight: '3.25rem', letterSpacing: '-0.02em', fontWeight: '700' }],
      'amount-review-unit': ['1.9375rem', { lineHeight: '3.25rem', letterSpacing: '-0.01em', fontWeight: '700' }],
      'amount-unit-s': ['1.625rem', { lineHeight: '3.5rem', fontWeight: '700' }],
      // Passcode pad digits (iOS lock screen: 36 pt light, 10 pt letters).
      'pin-digit': ['2.25rem', { lineHeight: '2.5rem', fontWeight: '300' }],
      'pin-letters': ['0.625rem', { lineHeight: '0.75rem', letterSpacing: '0.18em', fontWeight: '600' }],
      'keypad-digit': ['1.625rem', { lineHeight: '2rem', fontWeight: '400' }],
      // Amount keypad with letters (iOS number pad: 25 pt digit over 10 pt letters, 2 pt tracking).
      'keypad-digit-l': ['1.625rem', { lineHeight: '1.75rem', fontWeight: '400' }],
      'keypad-letters': ['0.625rem', { lineHeight: '0.75rem', letterSpacing: '0.2em', fontWeight: '700' }],
      // The decimal key: a 28 pt glyph that sits on the digits' baseline.
      'keypad-decimal': ['1.75rem', { lineHeight: '1.75rem', fontWeight: '400' }],
      'display': ['2.5rem', { lineHeight: '2.75rem', letterSpacing: '-0.02em', fontWeight: '700' }],
      'title1': ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.01em', fontWeight: '700' }],
      'title2': ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '-0.01em', fontWeight: '700' }],
      'title3': ['1.25rem', { lineHeight: '1.5625rem', fontWeight: '600' }],
      'headline': ['1.0625rem', { lineHeight: '1.375rem', fontWeight: '600' }],
      'body': ['1.0625rem', { lineHeight: '1.375rem' }],
      'callout': ['1rem', { lineHeight: '1.3125rem' }],
      'subhead': ['0.9375rem', { lineHeight: '1.25rem' }],
      'footnote': ['0.8125rem', { lineHeight: '1.125rem' }],
      'caption': ['0.75rem', { lineHeight: '1rem' }],
    },
    borderRadius: {
      'sm': '0.5rem',
      'md': '0.625rem',
      'lg': 'var(--radius)',
      'xl': '1rem',
      '2xl': '1.25rem',
      // Radius scale (GLASS-AND-LIFE B): screens use only these.
      'badge': 'var(--r-xs)',
      'icon': 'var(--r-sm)',
      'tile': 'var(--r-md)',
      'input': 'var(--r-input)',
      'card': 'var(--r-lg)',
      'hero': 'var(--r-xl)',
      'sheet': 'var(--r-sheet)',
      'pill': 'var(--r-pill)',
    },
    boxShadow: {
      e1: 'var(--ds-e1)',
      e2: 'var(--ds-e2)',
      keypad: 'var(--ds-keypad-shadow)',
    },
    spacing: {
      'safe-top': 'var(--ds-safe-top)',
      'safe-bottom': 'var(--ds-safe-bottom)',
    },

    animation: {
      'accordion-down': 'accordion-down 0.2s ease-out',
      'accordion-up': 'accordion-up 0.2s ease-out',
      'spin-around': 'spin-around calc(var(--speed) * 2) infinite linear',
      'slide': 'slide var(--speed) ease-in-out infinite alternate',
      'orbit': 'orbit calc(var(--duration)*1s) linear infinite',
      'shimmer': 'shimmer 8s infinite',
      'shimmer-x': 'shimmer-x 1.4s cubic-bezier(0.32, 0.72, 0, 1) infinite',
      'skeleton-pulse': 'skeleton-pulse 1.6s ease-in-out 600ms infinite',
      'ripple': 'ripple var(--duration,2s) ease calc(var(--i, 0)*.2s) infinite',
    },

    keyframes: {
      'shimmer-x': {
        '100%': { transform: 'translateX(100%)' },
      },
      'skeleton-pulse': {
        '0%, 100%': { opacity: '1' },
        '50%': { opacity: '0.6' },
      },
      'accordion-down': {
        from: { height: '0' },
        to: { height: 'var(--radix-accordion-content-height)' },
      },
      'accordion-up': {
        from: { height: 'var(--radix-accordion-content-height)' },
        to: { height: '0' },
      },
      'orbit': {
        '0%': {
          transform:
            'rotate(0deg) translateY(calc(var(--radius) * 1px)) rotate(0deg)',
        },
        '100%': {
          transform:
            'rotate(360deg) translateY(calc(var(--radius) * 1px)) rotate(-360deg)',
        },
      },
      'spin-around': {
        '0%': {
          transform: 'translateZ(0) rotate(0)',
        },
        '15%, 35%': {
          transform: 'translateZ(0) rotate(90deg)',
        },
        '65%, 85%': {
          transform: 'translateZ(0) rotate(270deg)',
        },
        '100%': {
          transform: 'translateZ(0) rotate(360deg)',
        },
      },
      'slide': {
        to: {
          transform: 'translate(calc(100cqw - 100%), 0)',
        },
      },
      'shimmer': {
        '0%, 90%, 100%': {
          'background-position': 'calc(-100% - var(--shimmer-width)) 0',
        },
        '30%, 60%': {
          'background-position': 'calc(100% + var(--shimmer-width)) 0',
        },
      },
      'shine-pulse': {
        '0%': {
          'background-position': '0% 0%',
        },
        '50%': {
          'background-position': '100% 100%',
        },
        'to': {
          'background-position': '0% 0%',
        },
      },
      'ripple': {
        '0%, 100%': {
          transform: 'translate(-50%, -50%) scale(1)',
        },
        '50%': {
          transform: 'translate(-50%, -50%) scale(0.9)',
        },
      },
    },
  },
}
export const plugins = [import('tailwindcss-animate')]
