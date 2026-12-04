import { Toaster as BaseToaster } from 'react-hot-toast'

/**
 * Toasts as Telegram Wallet shows them: a pill at the bottom, icon left,
 * visible 2.5 s, above the safe area and the native BottomButton.
 */
export function Toaster() {
  return (
    <BaseToaster
      position="bottom-center"
      containerStyle={{ bottom: 'calc(var(--ds-safe-bottom) + var(--ds-tabbar-space, 0px) + 16px)', left: 12, right: 12 }}
      toastOptions={{
        duration: 2500,
        // Glass pill (glass.css .ds-toast), 16 above the tab bar when it shows.
        className: 'ds-toast',
        style: {
          color: 'var(--ds-text)',
          borderRadius: '999px',
          padding: '12px 18px',
          minHeight: '48px',
          fontSize: '15px',
          lineHeight: '20px',
          maxWidth: '420px',
        },
        success: { duration: 2500, iconTheme: { primary: 'var(--ds-success)', secondary: 'var(--ds-surface)' } },
        error: { duration: 4000, iconTheme: { primary: 'var(--ds-danger)', secondary: 'var(--ds-surface)' } },
      }}
    />
  )
}
