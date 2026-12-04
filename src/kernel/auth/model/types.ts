export type Passcode = string | null
export type EncryptedPasscode = string | null

export type AuthPromiseCallback = (passcode: string) => void

export interface AuthContext {
  authenticate: (params?: AuthParams) => Promise<string>
  resetAuth: () => void
  passcode: Passcode
  authenticated: boolean
  _passcodeHash: string | null
  _onPasscodeSuccess: (newPasscode: Passcode) => void
  /** Reads the stored passcode again (after an unreadable storage). */
  _retryPasscodeRead: () => Promise<void>
  /**
   * Back on /passcode-setup or /passcode-request: rejects the pending
   * authenticate() with AuthCancelledError and returns to the screen that
   * asked. Writes nothing. False when no authenticate() is pending there.
   */
  _cancelAuth: () => boolean
}

export interface AuthParams {
  actionType?: 'startup' | 'request' | 'setup' | 'update'
  redirectTo?: string
  /**
   * Called (synchronously, before the cancel navigates) when the user leaves
   * the passcode screen with Back. authenticate() then rejects with
   * AuthCancelledError.
   */
  onCancel?: () => void
}
