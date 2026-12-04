import { Toaster as BaseToaster } from 'react-hot-toast'

/** Toasts on the design tokens: surface card, status icon colours, safe-area aware. */
export function Toaster() {
  return (
    <BaseToaster
      position="top-center"
      containerStyle={{ top: 'calc(var(--ds-safe-top) + 12px)' }}
      toastOptions={{
        className: 'shadow-e2',
        style: {
          background: 'var(--ds-surface)',
          color: 'var(--ds-text)',
          borderRadius: '14px',
          padding: '10px 14px',
          fontSize: '15px',
          lineHeight: '20px',
          maxWidth: '360px',
        },
        success: { iconTheme: { primary: 'var(--ds-success)', secondary: 'var(--ds-surface)' } },
        error: { iconTheme: { primary: 'var(--ds-danger)', secondary: 'var(--ds-surface)' } },
      }}
    />
  )
}
