import { describe, expect, it } from 'vitest'
import { isCoveredByDialog, keypadKeyFromKeyboard } from '../keyboard'

describe('keypadKeyFromKeyboard (desktop passcode and amount entry)', () => {
  it('maps digits, including the numpad', () => {
    expect(keypadKeyFromKeyboard({ key: '7' }, false)).toBe('7')
    expect(keypadKeyFromKeyboard({ key: '0' }, true)).toBe('0')
  })
  it('maps Backspace, also held', () => {
    expect(keypadKeyFromKeyboard({ key: 'Backspace' }, false)).toBe('backspace')
    expect(keypadKeyFromKeyboard({ key: 'Backspace', repeat: true }, false)).toBe('backspace')
  })
  it('a held digit does not type again', () => {
    expect(keypadKeyFromKeyboard({ key: '5', repeat: true }, false)).toBeNull()
  })
  it('separators only when the pad has a decimal key', () => {
    expect(keypadKeyFromKeyboard({ key: ',' }, true)).toBe('decimal')
    expect(keypadKeyFromKeyboard({ key: '.' }, true)).toBe('decimal')
    expect(keypadKeyFromKeyboard({ key: '.' }, false)).toBeNull()
  })
  it('leaves shortcuts and other keys to the browser', () => {
    expect(keypadKeyFromKeyboard({ key: '1', metaKey: true }, false)).toBeNull()
    expect(keypadKeyFromKeyboard({ key: 'r', ctrlKey: true }, false)).toBeNull()
    expect(keypadKeyFromKeyboard({ key: 'a' }, false)).toBeNull()
    expect(keypadKeyFromKeyboard({ key: 'Enter' }, false)).toBeNull()
  })
})

describe('isCoveredByDialog (digits never reach a PIN behind a sheet)', () => {
  const pad = { id: 'pad' } as unknown as Element
  const dialog = (contains: boolean) => ({ contains: (el: Element) => contains && el === pad }) as unknown as Element
  const doc = (...dialogs: Element[]) => ({ querySelectorAll: () => dialogs }) as unknown as Document
  it('no dialog: the pad has the keyboard', () => expect(isCoveredByDialog(pad, doc())).toBe(false))
  it('a dialog over the pad takes it', () => expect(isCoveredByDialog(pad, doc(dialog(false)))).toBe(true))
  it('a pad inside the dialog keeps it', () => expect(isCoveredByDialog(pad, doc(dialog(true)))).toBe(false))
})
