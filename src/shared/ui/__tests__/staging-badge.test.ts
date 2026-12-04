import { isStagingBuild } from '@/shared/lib/staging'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StagingBadge } from '../staging-badge'

describe('staging badge', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('renders the VITE_STAGING_BADGE text when set', () => {
    vi.stubEnv('VITE_STAGING_BADGE', 'STAGING · mainnet · limits 20 USDT')
    const html = renderToStaticMarkup(createElement(StagingBadge))
    expect(html).toContain('STAGING · mainnet · limits 20 USDT')
    expect(html).toContain('pointer-events-none')
    expect(isStagingBuild()).toBe(true)
  })

  it('renders nothing and is not a staging build when unset or blank', () => {
    vi.stubEnv('VITE_STAGING_BADGE', '')
    expect(renderToStaticMarkup(createElement(StagingBadge))).toBe('')
    expect(isStagingBuild()).toBe(false)
    vi.stubEnv('VITE_STAGING_BADGE', '   ')
    expect(renderToStaticMarkup(createElement(StagingBadge))).toBe('')
    expect(isStagingBuild()).toBe(false)
  })

  it('takes the text as a prop', () => {
    expect(renderToStaticMarkup(createElement(StagingBadge, { text: 'X' }))).toContain('>X<')
  })
})
