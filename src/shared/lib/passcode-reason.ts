/**
 * What the passcode screen says about the action it confirms. `text` is one
 * line above the dots (e.g. "Send 25.5 USDT to Alice"); `title` replaces the
 * screen title; `destructive` paints the line in the destructive colour (e.g.
 * sign-out). Set by the caller right before `authenticate()`, cleared when it
 * settles. Display only.
 */
interface PasscodePrompt {
  text?: string
  title?: string
  destructive?: boolean
}

let prompt: PasscodePrompt = {}

export function setPasscodeReason(text: string | undefined, options: Omit<PasscodePrompt, 'text'> = {}) {
  prompt = text === undefined && !options.title ? {} : { ...options, text }
}

export function getPasscodeReason() {
  return prompt.text
}

export function getPasscodePrompt(): PasscodePrompt {
  return prompt
}
