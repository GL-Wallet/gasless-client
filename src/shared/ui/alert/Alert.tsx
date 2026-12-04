/* eslint-disable ts/no-redeclare */
import type {
  Dispatch,
  PropsWithChildren,
  ReactNode,
  SetStateAction,
} from 'react'
import { Button, Subheadline } from '@telegram-apps/telegram-ui'

import { Drawer } from '@xelene/vaul-with-scroll-fix'
import { createContext, memo, useContext, useState } from 'react'
import { FloatingSheet } from '../floating-sheet'

interface AlertState {
  title: ReactNode
  description: ReactNode
}

interface AlertActions {
  handleCancel: () => void
  handleContinue: () => void
}

interface AlertContext {
  isOpen: boolean
  state: AlertState
  setIsOpen: Dispatch<SetStateAction<boolean>>
  setState: Dispatch<SetStateAction<AlertState>>
  setActions: Dispatch<SetStateAction<Partial<AlertActions> | null>>
}

const initialState: AlertState = { title: '', description: '' }

const AlertContext = createContext({} as AlertContext)

export const AlertProvider = memo(({ children }: PropsWithChildren) => {
  const [isOpen, setIsOpen] = useState<boolean>(false)
  const [state, setState] = useState<AlertState>(initialState)
  const [actions, setActions] = useState<Partial<AlertActions> | null>(null)

  const handleCancel = () => {
    actions?.handleCancel?.()
    setIsOpen(false)
  }

  const handleContinue = () => {
    actions?.handleContinue?.()
    setIsOpen(false)
  }

  return (
    <AlertContext.Provider
      value={{ isOpen, state, setActions, setIsOpen, setState }}
    >
      <FloatingSheet className="!bg-ds-bg" open={isOpen} onOpenChange={setIsOpen} title={state.title}>
        <div className="flex flex-col gap-5 px-4 pb-4">
          <Drawer.Description asChild>
            <Subheadline level="1" Component="p" className="text-center text-ds-text-secondary">{state.description}</Subheadline>
          </Drawer.Description>
          <div className="flex gap-2">
            <Button mode="bezeled" size="l" stretched onClick={handleCancel}>Cancel</Button>
            <Button mode="filled" size="l" stretched onClick={handleContinue}>Continue</Button>
          </div>
        </div>
      </FloatingSheet>
      {children}
    </AlertContext.Provider>
  )
})

export function useAlert() {
  const context = useContext(AlertContext)
  if (!context) {
    throw new Error('useAlert must be used within a AlertProvider')
  }
  return context
}
