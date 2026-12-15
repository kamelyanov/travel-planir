import { create } from 'zustand'

let toastTimer = null

export const useModalStore = create((set) => ({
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
