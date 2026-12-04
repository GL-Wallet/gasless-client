import { setBootProgress } from '@/shared/lib/boot-splash'
import { memo, useEffect } from 'react'

/** Sparkles around the icon: offset from the centre and phase (index.html has the same list). */
const STARS = [
  ['-86px', '-40px', '0s'],
  ['78px', '-62px', '-.7s'],
  ['92px', '26px', '-1.5s'],
  ['-70px', '48px', '-2.2s'],
  ['-30px', '-88px', '-1.1s'],
  ['40px', '78px', '-2.6s'],
] as const

/**
 * Startup screen while the stores load. The same markup and CSS (index.html,
 * `.glb*`) as the pre-JS splash, which stays on top until this unmounts, so
 * the hand-over never moves a pixel: the Gasless icon in Telegram's upload
 * ring (it advances with the real boot steps), drifting premium-star
 * sparkles, the name and the tagline. When startup ends (Loaders) the pre-JS
 * copy scales down and fades into the app (250 ms). Static under reduced motion.
 */
export const SplashPage = memo(() => {
  useEffect(() => {
    // The bundle is running: a third of the way.
    setBootProgress(0.3)
  }, [])

  return (
    <div data-gl-splash aria-busy="true" aria-label="Gasless" className="glb">
      <div className="glb-c">
        <div className="glb-s">
          <div className="glb-g" />
          {STARS.map(([x, y, delay]) => (
            <i key={x} className="glb-x" style={{ '--x': x, '--y': y, 'animationDelay': delay } as React.CSSProperties} />
          ))}
          <svg className="glb-r" viewBox="0 0 132 132" aria-hidden="true">
            <circle className="k" cx="66" cy="66" r="63" />
            <circle className="a" cx="66" cy="66" r="63" />
          </svg>
          <div className="glb-t">
            <svg viewBox="0 0 28 28" aria-hidden="true">
              <circle cx="14" cy="14" r="14" fill="#fff" opacity=".24" />
              <path d="M15.7 4.9 7.8 15.4h5l-1.2 7.7 8.2-10.9h-5.1l1-7.3Z" fill="#fff" />
            </svg>
          </div>
        </div>
        <div className="glb-w">Gasless</div>
        <div className="glb-h">USDT on TRON for about $1</div>
      </div>
    </div>
  )
})
