import type { ComponentType } from 'react'
import type { AuthParams } from '../model/types'
import { useLayoutEffect } from 'react'
import { useAuth } from '../model/useAuth'

export function withAuth<P extends object>(
  Component: ComponentType<P>,
  authParams?: AuthParams,
) {
  return (props: P) => {
    const { authenticated, authenticate } = useAuth()

    useLayoutEffect(() => {
      if (!authenticated) {
        // A cancel, or a setup that could not be saved (it showed a toast):
        // the screen asks again on its next render; never an unhandled rejection.
        authenticate(authParams).catch(() => {})
      }
    }, [authenticated, authenticate])

    return <Component {...props} />
  }
}
