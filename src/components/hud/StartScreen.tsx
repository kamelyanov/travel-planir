import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Coffee, Compass, FilePlus2, Flag, Home, PlayCircle, Sparkles, Trash2 } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { getTripReadiness } from '../../lib/tripReadiness'
import { ReadinessRing } from './ReadinessRing'
import { TemplateCards } from './TemplatePicker'

const FEATURES = ['Расписание и ожидание', 'Закрепление времени', 'Заметки и бюджет', 'Чек-лист']

const ILLUSTRATION_STEPS = [
  { icon: Home, title: 'Дом', time: 'выход 18:20', accent: '#10B981' },
  { icon: Coffee, title: 'Кофейня', time: '30 мин', accent: '#38BDF8' },
  { icon: Flag, title: 'Мероприятие', time: 'к 19:30', accent: '#F43F5E' },
]
const ILLUSTRATION_LEGS = ['15 мин', '20 мин']

function RouteIllustration() {
  return (
    <div className="flex w-full items-stretch justify-center gap-1 sm:gap-1.5" aria-hidden="true">
      {ILLUSTRATION_STEPS.map((step, index) => (
        <div key={step.title} className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
          {index > 0 && (
            <div className="flex flex-shrink-0 flex-col items-center pb-4">
              <div className="relative w-6 border-t-2 border-dashed border-line-strong sm:w-12">
                <ArrowRight size={11} className="absolute -right-1 -top-[7px] text-ink-dim" />
              </div>
              <span className="mt-1 whitespace-nowrap text-[9px] tnum text-ink-dim">
                {ILLUSTRATION_LEGS[index - 1]}
              </span>
            </div>
          )}
          <div
            className="min-w-0 flex-1 rounded-xl border border-line px-2 py-2 text-center shadow-node"
            style={{ backgroundColor: 'var(--node-surface)' }}
          >
            <div
              className="mx-auto mb-1 flex h-6 w-6 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${step.accent}22`, color: step.accent }}
            >
              <step.icon size={12} />
            </div>
            <div className="truncate text-[11px] font-medium text-ink">{step.title}</div>
            <div className="truncate text-[9px] tnum text-ink-muted">{step.time}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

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
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mb-3 shadow-accent-glow">
            <Sparkles size={22} />
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink mb-2">
            Во сколько выйти, чтобы успеть?
          </h2>
          <p className="text-sm text-ink-muted max-w-md leading-relaxed">
            Соберите маршрут из точек — карточки сами посчитают, когда выходить и сколько времени останется до события.
          </p>
          <div className="mt-5 mb-5 w-full max-w-md">
            <RouteIllustration />
          </div>
          <div className="flex flex-wrap justify-center gap-1.5 text-[10px] font-medium text-ink-muted">
            {FEATURES.map((feature) => (
              <span key={feature} className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-line">
                {feature}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => createTrip()}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-inner bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors shadow-accent-glow"
        >
          <FilePlus2 size={16} />
          Составить свой маршрут
        </button>
        <button
          type="button"
          onClick={() => createDemoTrip()}
          className="mt-2 w-full flex items-center justify-center gap-1.5 py-2 rounded-inner text-[11px] font-medium text-ink-dim hover:text-ink transition-colors"
        >
          <PlayCircle size={12} />
          Сначала посмотреть демо-маршрут
        </button>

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

        <button
          type="button"
          onClick={() => setShowTemplates(!showTemplates)}
          className="mt-2 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-inner text-xs font-medium text-ink-muted bg-white/[0.03] border border-line hover:text-ink hover:border-line-strong transition-colors"
          aria-expanded={showTemplates}
        >
          <Compass size={13} />
          {showTemplates ? 'Скрыть шаблоны' : 'Или взять готовый шаблон'}
        </button>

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
