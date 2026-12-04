import { createContext, useContext } from 'react'

/** What the app knows about a TRON address: a saved contact or a label. */
export interface ContactIdentity {
  /** Contact name or label, e.g. "Alex" or "Binance deposit". */
  name: string
  /** Optional picture (Telegram avatar of a @username contact). */
  avatarUrl?: string
}

export type ContactResolver = (address: string) => ContactIdentity | undefined

const ContactResolverContext = createContext<ContactResolver>(() => undefined)

/**
 * Plug point for the address book (it lands from ui/send). Wrap the app, or a
 * screen, in `<ContactResolverProvider value={address => …}>` and the Activity
 * rows show the contact's name and picture. Without a provider every address
 * resolves to undefined and rows fall back to the short address + identicon.
 */
export const ContactResolverProvider = ContactResolverContext.Provider

export function useContactResolver(): ContactResolver {
  return useContext(ContactResolverContext)
}

/** "TXYZ…AeBf": 4 + 4 characters, short enough for a 360 px row next to an amount. */
export function shortAddress(address: string) {
  return address.length > 11 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address
}
