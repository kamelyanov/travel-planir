import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, Info, Pin, X } from 'lucide-react'
import { useModalStore } from '../../store/useModalStore'

export function ModalDialog() {
  const { modal, closeModal, confirm } = useModalStore()

  if (!modal) return null
  const isConfirm = modal.type === 'confirm'
  const isPrimary = modal.tone === 'primary'

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm"
        onClick={closeModal}
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={{ duration: 0.18 }}
          className="w-full max-w-sm rounded-card bg-white p-6 shadow-hero border border-ozon-line"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-start gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              isConfirm && !isPrimary ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-ozon-accent'
            }`}>
              {isConfirm ? (isPrimary ? <Pin size={19} /> : <AlertTriangle size={19} />) : <Info size={19} />}
            </div>
            <h3 className="text-base font-semibold text-ozon-text-primary leading-snug pt-1">
              {modal.title}
            </h3>
          </div>

          <p className="text-sm text-ozon-text-secondary leading-relaxed mb-6">
            {modal.message}
          </p>

          <div className="flex gap-2">
            {isConfirm ? (
              <>
                <button type="button" onClick={closeModal} className="ozon-btn-secondary flex-1">
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  className={`${isPrimary ? 'ozon-btn-primary' : 'ozon-btn-danger'} flex-1`}
                >
                  {modal.confirmLabel}
                </button>
              </>
            ) : (
              <button type="button" onClick={closeModal} className="ozon-btn-primary flex-1">
                <X size={15} />
                Понятно
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
