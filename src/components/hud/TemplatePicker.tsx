import { motion, AnimatePresence } from 'framer-motion'
import { FilePlus2, X } from 'lucide-react'
import { TRIP_TEMPLATES } from '../../data/tripTemplates'

interface TemplateCardsProps {
  onSelect: (templateId: string) => void
}

export function TemplateCards({ onSelect }: TemplateCardsProps) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {TRIP_TEMPLATES.map((template) => (
        <button
          key={template.id}
          type="button"
          onClick={() => onSelect(template.id)}
          className="flex items-start gap-3 p-3.5 rounded-inner bg-white/[0.03] border border-line text-left transition-all hover:border-line-accent hover:bg-accent-soft/40 hover:shadow-accent-glow"
        >
          <span className="text-2xl leading-none mt-0.5" aria-hidden="true">{template.icon}</span>
          <span className="min-w-0">
            <span className="block text-sm font-medium text-ink">{template.title}</span>
            <span className="block text-[11px] leading-relaxed text-ink-muted mt-1">
              {template.description}
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}

interface TemplatePickerDialogProps {
  open: boolean
  onClose: () => void
  onSelectTemplate: (templateId: string) => void
  onCreateBlank: () => void
}

export function TemplatePickerDialog({ open, onClose, onSelectTemplate, onCreateBlank }: TemplatePickerDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-xl rounded-card bg-surface p-5 sm:p-6 shadow-dock border border-line-strong max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Выбор шаблона поездки"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-ink">С чего начнём?</h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  Шаблон создаст готовый маршрут — время посчитается автоматически, точки и длительности можно менять.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-white/[0.06] transition-colors"
                aria-label="Закрыть"
              >
                <X size={16} />
              </button>
            </div>

            <TemplateCards onSelect={onSelectTemplate} />

            <button
              type="button"
              onClick={onCreateBlank}
              className="mt-3 w-full flex items-center justify-center gap-2 py-3 rounded-inner border border-dashed border-line-strong text-xs font-medium text-ink-muted hover:text-accent hover:border-line-accent hover:bg-white/[0.03] transition-all"
            >
              <FilePlus2 size={14} />
              Начать с пустого листа
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
