import type { UserData } from '@/entities/user'
import { useEffect, useRef } from 'react'

/** Friends who joined in the current calendar month (from the friends list). */
export function joinedThisMonth(friends: UserData[] | undefined, now = new Date()): number | undefined {
  if (!friends)
    return undefined
  return friends.filter((f) => {
    const d = f.createdAt ? new Date(f.createdAt) : undefined
    return !!d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  }).length
}

/** Remembers the last Rewards layout, so a returning referrer does not see the new-user hero flash while loading. */
const ACTIVE_KEY = 'gasless.rewards.active'

export function useRewardsLayout(active: boolean | undefined): boolean {
  const cached = useRef<boolean>((() => {
    try {
      return localStorage.getItem(ACTIVE_KEY) === '1'
    }
    catch {
      return false
    }
  })())
  useEffect(() => {
    if (active === undefined)
      return
    try {
      localStorage.setItem(ACTIVE_KEY, active ? '1' : '0')
    }
    catch {
      // No storage: the hero may flash once next time.
    }
  }, [active])
  return active ?? cached.current
}
