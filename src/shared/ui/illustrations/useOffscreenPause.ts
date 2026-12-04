import { useEffect, useRef } from 'react'

/**
 * Pauses the CSS loops (illustrations.css) inside an illustration while it is
 * off screen: toggles `ill-paused` on the root, which sets animation-play-state.
 */
export function useOffscreenPause<T extends Element>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined')
      return
    const observer = new IntersectionObserver(([entry]) => {
      el.classList.toggle('ill-paused', !entry.isIntersecting)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return ref
}
