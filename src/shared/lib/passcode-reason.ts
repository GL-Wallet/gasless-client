/**
 * One line the passcode screen shows above the dots, saying what the passcode
 * confirms (e.g. "Send 25.5 USDT to Alice"). Set by the caller right before
 * `authenticate()`, cleared when it resolves. Display only.
 */
let reason: string | undefined

export function setPasscodeReason(text: string | undefined) {
  reason = text
}

export function getPasscodeReason() {
  return reason
}
