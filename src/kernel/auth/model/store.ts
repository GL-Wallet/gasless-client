/* eslint-disable ts/no-use-before-define */
import type { Passcode } from './types'

import { create } from 'zustand'

/**
 * What the stored passcode read said. `pending` until the first read ends;
 * `unreadable` = storage failed: a hash may exist, so setup is never offered
 * and the unlock screen shows Retry instead of a pad that rejects every code.
 */
export type PasscodeReadState = 'pending' | 'found' | 'none' | 'unreadable'

interface State {
  passcode: Passcode
  hashedPasscode: string | null
  requiresSetup: boolean
  passcodeRead: PasscodeReadState
  isAuthenticated: boolean
}

interface Actions {
  set: (data: Partial<State>) => void
  resetStore: () => void
}

const initialState: State = {
  passcode: null,
  hashedPasscode: null,
  // Unknown until read: never "setup" by default (that overwrote existing hashes).
  requiresSetup: false,
  passcodeRead: 'pending',
  isAuthenticated: false,
}

export const getPasscode = () => useAuthStore.getState().passcode

export const useAuthStore = create<State & Actions>(set => ({
  ...initialState,

  set(data) {
    set(state => ({ ...state, ...data }))
  },

  resetStore() {
    set(initialState)
  },
}))
