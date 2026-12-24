import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Compass, FilePlus2, PlayCircle, Sparkles, Trash2 } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { getTripReadiness } from '../../lib/tripReadiness'
import { ReadinessRing } from './ReadinessRing'
import { TemplateCards } from './TemplatePicker'

const FEATURES = ['Расписание и ожидание', 'Закрепление времени', 'Заметки и бюджет', 'Чек-лист']

export function StartScreen() {
  const [showTemplates, setShowTemplates] = useState(false)
  const {
    createDemoTrip,
    createTrip,
    createTripFromTemplate,
    trips,
    setActiveTrip,
    deleteTrip,
    undoLastDelete,
  } = useTripStore()
  const { showConfirm, showToast } = useModalStore()

  const handleDeleteTrip = (tripId: string, title: string) => {
    showConfirm('Удалить поездку?', `«${title}» будет удалена. Можно отменить в уведомлении.`, () => {
      deleteTrip(tripId)
      showToast('Поездка удалена', { label: 'Отменить', onClick: undoLastDelete }, 6000)
    })
  }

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

        {trips.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-dim">
              Мои поездки
            </div>
            <div className="space-y-1.5 max-h-[32vh] overflow-y-auto pr-0.5">
              {trips.map((trip) => {
                const readiness = getTripReadiness(trip)
                return (
                  <div
                    key={trip.id}
                    className="flex items-center gap-3 rounded-inner border border-line bg-white/[0.03] px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTrip(trip.id)}
                      className="flex flex-1 items-center gap-3 min-w-0 text-left"
                    >
                      <ReadinessRing percent={readiness.percent} size={36} strokeWidth={3} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">
                          {trip.title || 'Поездка'}
                        </span>
                        <span className="block text-[11px] text-ink-muted">
                          {trip.routes.length} {trip.routes.length === 1 ? 'точка' : 'точки'} · {readiness.percent}%
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTrip(trip.id, trip.title || 'Поездка')}
                      className="p-1.5 rounded-lg text-ink-dim hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                      aria-label={`Удалить поездку ${trip.title || ''}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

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
