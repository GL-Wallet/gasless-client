import { create } from 'zustand'

/**
 * True while a social sheet (receipt, check detail) is open. That sheet drives
 * the MainButton with its own action, so the page under it hides its button:
 * one primary action on screen, never two.
 */
export const useSocialSheetStore = create<{ open: boolean, setOpen: (open: boolean) => void }>(set => ({
  open: false,
  setOpen: open => set({ open }),
}))
