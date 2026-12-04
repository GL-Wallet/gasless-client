import { describe, expect, it } from 'vitest'
import { addToHomeStep, isFreshSetup } from '../model/home-step'

describe('add to home step', () => {
  it('is offered only when the client can add a shortcut that is not there yet', () => {
    expect(addToHomeStep('missed')).toBe('offer')
  })
  it('shows done once added', () => {
    expect(addToHomeStep('added')).toBe('done')
  })
  it('is hidden where the Telegram API cannot add one, or while unknown', () => {
    expect(addToHomeStep('unsupported')).toBeNull()
    expect(addToHomeStep('unknown')).toBeNull()
    expect(addToHomeStep('loading')).toBeNull()
  })
  it('prompts only right after creating or importing a wallet', () => {
    expect(isFreshSetup('post_create')).toBe(true)
    expect(isFreshSetup('post_import')).toBe(true)
    expect(isFreshSetup(null)).toBe(false)
    expect(isFreshSetup('home')).toBe(false)
  })
})
