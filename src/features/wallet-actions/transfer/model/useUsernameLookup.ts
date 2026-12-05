import { useMutation, useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { socialApi } from '@/features/social/model/api'
import { requestWriteAccess, shareURL } from '@/shared/lib/telegram'

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(setDebounced, ms, value)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

export type UsernameLookupState
  = | { state: 'looking' }
    | { state: 'found', username: string, address: string }
    | { state: 'notFound' }
    | { state: 'rateLimited' }
    | { state: 'error', retry: () => void }

/**
 * "@username" to a Gasless user's address (spec 003 §4, flag socialPayments).
 * Only users who opted in resolve. The lookup is debounced (600 ms) and the
 * caller fills the address only after an explicit "Use" tap, so a pause at
 * "@alice" while typing "@alice_smith" never fills in @alice. Not found
 * (not on Gasless, or not findable: the same 404) offers an invite.
 */
export function useUsernameLookup(typed: string | null) {
  const username = useDebounced(typed, 600)
  const settled = !!typed && username === typed

  const lookup = useQuery({
    queryKey: ['social-lookup', username],
    queryFn: () => socialApi.lookupUsername(username!),
    enabled: settled,
    retry: false,
    staleTime: 60_000,
  })

  const invite = useMutation({
    mutationFn: async (text: string) => {
      // The bot needs write access to tell the sender when the friend joins.
      await requestWriteAccess().catch(() => 'unavailable')
      const created = await socialApi.createInvite(username!)
      if (!created.link)
        throw new Error('Invite link unavailable')
      shareURL(created.link, text)
      return created
    },
  })

  const status = lookup.isError && isAxiosError(lookup.error) ? lookup.error.response?.status : undefined
  const result: UsernameLookupState = !settled || lookup.isLoading
    ? { state: 'looking' }
    : lookup.data
      ? { state: 'found', username: lookup.data.username, address: lookup.data.address }
      : status === 404
        ? { state: 'notFound' }
        : status === 429
          ? { state: 'rateLimited' }
          : { state: 'error', retry: () => void lookup.refetch() }

  return { username: typed, result, invite }
}
