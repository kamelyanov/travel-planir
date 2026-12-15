import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, X } from 'lucide-react'
import { useModalStore } from '../../store/useModalStore'

export function Toast() {
  const { toast, dismissToast } = useModalStore()

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="fixed bottom-5 inset-x-4 z-50 flex justify-center print-hidden pointer-events-none"
          role="status"
          aria-live="polite"
        >
          <div className="pointer-events-auto flex items-center gap-2.5 max-w-sm w-full sm:w-auto rounded-inner bg-slate-900 text-white shadow-hero border border-slate-700 px-4 py-3">
            <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
            <span className="text-xs font-medium leading-snug flex-1">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action.onClick()
                  dismissToast()
                }}
                className="text-xs font-bold text-blue-300 hover:text-blue-200 px-2 py-1 rounded-md hover:bg-slate-800 transition-colors flex-shrink-0"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={dismissToast}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors flex-shrink-0"
              aria-label="Закрыть уведомление"
            >
              <X size={13} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
