import { create } from 'zustand'
import type { ModalState, ToastState } from '../types'

export interface ConfirmOptions {
  confirmLabel?: string
  tone?: 'danger' | 'primary'
}

export type ToastAction = NonNullable<ToastState['action']>

interface ModalStore {
  modal: ModalState | null
  toast: ToastState | null
  showConfirm: (title: string, message: string, onConfirm: () => void, options?: ConfirmOptions) => void
  showAlert: (title: string, message: string) => void
  closeModal: () => void
  confirm: () => void
  showToast: (message: string, action?: ToastAction | null, duration?: number) => void
  dismissToast: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | null = null

export const useModalStore = create<ModalStore>((set) => ({
  modal: null,
  toast: null,

  showConfirm: (title, message, onConfirm, options = {}) => {
    set({
      modal: {
        type: 'confirm',
        title,
        message,
        onConfirm,
        confirmLabel: options.confirmLabel || 'Удалить',
        tone: options.tone || 'danger',
      },
    })
  },

  showAlert: (title, message) => {
    set({ modal: { type: 'alert', title, message } })
  },

  closeModal: () => {
    set({ modal: null })
  },

  confirm: () => {
    const { modal } = useModalStore.getState()
    if (modal?.onConfirm) modal.onConfirm()
    set({ modal: null })
  },

  showToast: (message, action = null, duration = 3500) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: { message, action } })
    toastTimer = setTimeout(() => set({ toast: null }), duration)
  },

  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: null })
  },
}))
