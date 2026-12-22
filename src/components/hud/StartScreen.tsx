import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Compass, FilePlus2, PlayCircle, Sparkles } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { TemplateCards } from './TemplatePicker'

const FEATURES = ['Расписание и ожидание', 'Закрепление времени', 'Заметки и бюджет', 'Чек-лист']

export function StartScreen() {
  const [showTemplates, setShowTemplates] = useState(false)
  const { createDemoTrip, createTrip, createTripFromTemplate } = useTripStore()

  return (
    <div className="canvas-dots absolute inset-0 z-10 overflow-y-auto flex items-start sm:items-center justify-center p-3 pt-20 sm:p-6 sm:pt-24">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="glass-panel w-full max-w-xl p-5 sm:p-8 my-auto"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mb-3 shadow-accent-glow">
            <Sparkles size={22} />
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink mb-2">
            Во сколько выйти, чтобы успеть?
          </h2>
          <p className="text-sm text-ink-muted max-w-md leading-relaxed">
            Карты подскажут, сколько ехать. Мы рассчитаем, когда собираться и выходить — с учётом расписаний транспорта, пересадок и запаса перед событием.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-1.5 text-[10px] font-medium text-ink-muted">
            {FEATURES.map((feature) => (
              <span key={feature} className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-line">
                {feature}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => createDemoTrip()}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-inner bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors shadow-accent-glow"
        >
          <PlayCircle size={16} />
          Открыть демо-маршрут со всеми возможностями
        </button>
        <p className="mt-2 text-center text-[11px] text-ink-dim">
          На завтра: расписание автобуса, закреплённое время, заметки, бюджет и чек-лист
        </p>

        <div className="mt-4 grid sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates(!showTemplates)}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-inner text-xs font-medium text-ink-muted bg-white/[0.03] border border-line hover:text-ink hover:border-line-strong transition-colors"
            aria-expanded={showTemplates}
          >
            <Compass size={13} />
            {showTemplates ? 'Скрыть шаблоны' : 'Готовый шаблон'}
          </button>
          <button
            type="button"
            onClick={() => createTrip()}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-inner text-xs font-medium text-ink-muted bg-white/[0.03] border border-line hover:text-ink hover:border-line-strong transition-colors"
          >
            <FilePlus2 size={13} />
            Начать с нуля
          </button>
        </div>

        <AnimatePresence initial={false}>
          {showTemplates && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="pt-3">
                <TemplateCards onSelect={(templateId) => createTripFromTemplate(templateId)} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
