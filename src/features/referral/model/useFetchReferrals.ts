import type { UserData } from '@/entities/user'
import { useUser } from '@/entities/user'

import { api } from '@/kernel/api'
import { useCallback, useState } from 'react'

interface UseFetchReferralsProps {
  currentPage: React.MutableRefObject<number>
  pageSize: React.MutableRefObject<number>
}

interface UseFetchReferralsReturn {
  referralList: UserData[]
  hasMoreReferrals: boolean
  isLoading: boolean
  /** Last load error; cleared on the next successful load. */
  error: unknown
  fetchReferralList: () => Promise<void>
  fetchNextReferrals: () => Promise<void>
}

export function useFetchReferrals({
  currentPage,
  pageSize,
}: UseFetchReferralsProps): UseFetchReferralsReturn {
  const user = useUser()

  const [referralList, setReferralList] = useState<UserData[]>([])
  const [hasMoreReferrals, setHasMoreReferrals] = useState<boolean>(false)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [error, setError] = useState<unknown>(null)

  const fetchReferralList = useCallback(async () => {
    if (!user)
      return

    setIsLoading(true)
    try {
      const response = await api.getReferrals(user?.id, {
        page: currentPage.current,
        limit: pageSize.current,
      })

      setError(null)
      if (!response)
        return

      setReferralList(response)
      setHasMoreReferrals(response?.length === pageSize?.current)
      if (response?.length === pageSize?.current)
        currentPage.current++
    }
    catch (caught) {
      console.error('Failed to fetch referrals: ', caught)
      setError(caught)
    }
    finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, user])

  const fetchNextReferrals = useCallback(async () => {
    if (!user)
      return

    setIsLoading(true)
    setHasMoreReferrals(false)
    try {
      const response = await api.getReferrals(user.id, {
        page: currentPage.current,
        limit: pageSize.current,
      })

      setError(null)
      if (!response)
        return

      setReferralList(prev => [...prev, ...response])
      setHasMoreReferrals(response.length === pageSize.current)
      if (response.length === pageSize.current)
        currentPage.current++
    }
    catch (caught) {
      console.error('Failed to fetch referrals: ', caught)
      setError(caught)
    }
    finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, user])

  return {
    referralList,
    hasMoreReferrals,
    isLoading,
    error,
    fetchReferralList,
    fetchNextReferrals,
  }
}
