import { afterEach, describe, expect, it, vi } from 'vitest'
import { refreshViewportOnResize, resetViewportRefreshForTests } from '../init'

describe('refreshViewportOnResize', () => {
  afterEach(() => {
    resetViewportRefreshForTests()
    vi.useRealTimers()
  })

  it('asks the client for the viewport once per resize burst', () => {
    vi.useFakeTimers()
    const target = new EventTarget()
    const post = vi.fn()
    refreshViewportOnResize(target as unknown as Window, post)
    target.dispatchEvent(new Event('resize'))
    target.dispatchEvent(new Event('resize'))
    expect(post).not.toHaveBeenCalled()
    vi.advanceTimersByTime(150)
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('web_app_request_viewport')
  })

  it('binds once', () => {
    vi.useFakeTimers()
    const target = new EventTarget()
    const post = vi.fn()
    refreshViewportOnResize(target as unknown as Window, post)
    refreshViewportOnResize(target as unknown as Window, post)
    target.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(150)
    expect(post).toHaveBeenCalledTimes(1)
  })
})
