import type { User as TelegramUser } from '@telegram-apps/sdk-react'

import type { CreateUser, User } from './types'
import { api } from '@/kernel/api'

import { cloudStorageService } from '@/kernel/cloud-storage'
import { create } from 'zustand'
import { USER_STORAGE_KEY } from '../constants'
import { createUser as createUserQuery, getUser } from './queries'

interface State {
  user: User | null
  loading: boolean
}

interface Actions {
  loadUser: (telegramUser: TelegramUser, referrerId?: string) => Promise<void>
  createUser: (data: CreateUser) => Promise<void>
  resetStore: () => void
}

const initialState: State = {
  user: null,
  loading: false,
}

export const useUserStore = create<State & Actions>((set, get) => ({
  ...initialState,

  async loadUser(telegramUser, referrerId) {
    set({ loading: true })

    try {
      const userFromDb = await getUser()

      if (userFromDb?.id) {
        set({ user: { id: userFromDb?.id } })

        if (telegramUser.languageCode) {
          try {
            api.updateUserLocale({ locale: telegramUser.languageCode })
          }
          catch {
            console.error('Error during update user locale')
          }
        }
      }
      else {
        const { createUser } = get()
        const newUserData: CreateUser = {
          userName: telegramUser.username!,
          referrerId,
        }

        await createUser(newUserData)
      }
    }
    catch {
      const userId = await cloudStorageService.get<string>(USER_STORAGE_KEY)
      if (userId)
        return set({ user: { id: userId } })
    }
    finally {
      set({ loading: false })
    }
  },

  // TODO: refactoring
  async createUser(data) {
    set({ loading: true })

    try {
      const newUser = await createUserQuery(data)
      if (!newUser?.id)
        return

      set({ user: { id: newUser.id } })
    }
    catch {
      throw new Error('Error creating user')
    }
    finally {
      set({ loading: false })
    }
  },

  resetStore() {
    set(initialState)
  },
}))

// Persist the user id only when it changes. Never write undefined: JSON.stringify(undefined)
// is not a string, so CloudStorage would get "undefined" or reject the call.
useUserStore.subscribe((state, prevState) => {
  const id = state.user?.id
  const prevId = prevState.user?.id
  if (id === prevId)
    return

  if (id) {
    cloudStorageService.set(USER_STORAGE_KEY, id)
  }
  else {
    // User was reset (logout / wallet wipe): remove the key instead of storing an empty value.
    void (async () => {
      try {
        await cloudStorageService.cloudStorage.delete(USER_STORAGE_KEY)
      }
      catch (error) {
        console.error('Failed to delete from CloudStorage:', error)
      }
    })()
  }
})
