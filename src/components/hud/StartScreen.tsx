import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Coffee,
  Compass,
  Flag,
  Home,
  MapPin,
  Play,
  ShieldCheck,
  Trash2,
  TrainFront,
} from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { getTripReadiness } from '../../lib/tripReadiness'
import { ReadinessRing } from './ReadinessRing'
import { TemplateCards } from './TemplatePicker'

const PREVIEW_STOPS = [
  { icon: Home, title: 'Дом', note: 'Сборы 25 минут', time: '16:42', action: 'Выход', color: '#237a65' },
  { icon: Coffee, title: 'Кофейня у парка', note: 'Пребывание 45 минут', time: '17:00', action: 'Прибытие', color: '#b46a28' },
  { icon: Flag, title: 'Концертный зал', note: 'Вход с места 12А', time: '19:00', action: 'К событию', color: '#be462e' },
]

function RoutePreview() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
      <div className="absolute -inset-5 -z-10 rounded-[40px] border border-line/60" aria-hidden="true" />
      <div className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-glass">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-7 sm:py-6">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-ink-muted">
              <CalendarDays size={14} />
              29 декабря · вечер
            </div>
            <h2 className="font-display text-xl font-semibold tracking-[-0.025em] text-ink sm:text-2xl">Вечер в городе</h2>
          </div>
          <span className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full bg-positive-soft px-3 py-1.5 text-[11px] font-semibold text-positive">
            <Check size={13} strokeWidth={2.5} />
            Всё успеваете
          </span>
        </div>

        <div className="px-4 py-5 sm:px-6 sm:py-6">
          {PREVIEW_STOPS.map((stop, index) => (
            <div key={stop.title}>
              {index > 0 && (
                <div className="grid grid-cols-[48px_20px_minmax(0,1fr)] gap-3 py-1 sm:grid-cols-[58px_22px_minmax(0,1fr)] sm:gap-4">
                  <span />
                  <div className="relative flex justify-center">
                    <span className="h-11 border-l border-dashed border-line-strong" aria-hidden="true" />
                  </div>
                  <div className="flex h-11 items-center gap-2 text-[11px] font-medium text-ink-muted">
                    {index === 1 ? <TrainFront size={13} /> : <MapPin size={13} />}
                    {index === 1 ? 'Метро · 18 минут' : 'Пешком · 10 минут'}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-[48px_20px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[58px_22px_minmax(0,1fr)] sm:gap-4">
                <div className="text-right">
                  <div className="text-base font-semibold tracking-[-0.03em] text-ink tnum sm:text-lg">{stop.time}</div>
                  <div className="mt-0.5 text-[9px] text-ink-muted">{stop.action}</div>
                </div>
                <div className="relative flex justify-center">
                  <span className="h-3 w-3 rounded-full border-[3px] bg-surface" style={{ borderColor: stop.color }} aria-hidden="true" />
                </div>
                <div className="soft-surface flex min-w-0 items-center gap-3 rounded-2xl px-3.5 py-3.5 sm:px-4">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ color: stop.color, backgroundColor: `${stop.color}14` }}>
                    <stop.icon size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{stop.title}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-ink-muted">{stop.note}</span>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 divide-x divide-line border-t border-line px-2 py-4 text-center">
          <div><div className="text-sm font-semibold text-ink tnum">2 ч 18 мин</div><div className="mt-0.5 text-[10px] text-ink-muted">весь маршрут</div></div>
          <div><div className="text-sm font-semibold text-ink tnum">3 точки</div><div className="mt-0.5 text-[10px] text-ink-muted">по порядку</div></div>
          <div><div className="text-sm font-semibold text-ink tnum">30 мин</div><div className="mt-0.5 text-[10px] text-ink-muted">запас времени</div></div>
        </div>
      </div>
      <div className="absolute -bottom-4 -right-2 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs font-medium text-ink shadow-dock sm:-right-5">
        <Clock3 size={15} className="text-accent" />
        Пересчитано автоматически
      </div>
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
    <main className="canvas-dots absolute inset-0 z-10 overflow-y-auto pt-16">
      <div className="mx-auto grid w-full max-w-[1240px] items-center gap-14 px-5 py-10 sm:px-8 sm:py-14 lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[0.94fr_1.06fr] lg:gap-16 lg:py-16">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-xl"
          aria-labelledby="start-title"
        >
          <div className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-ink-muted">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent"><Compass size={14} /></span>
            Планирование без мысленной арифметики
          </div>
          <h1 id="start-title" className="font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.05em] text-ink sm:text-[56px] lg:text-[62px]">
            <span className="block">Во сколько выйти</span><span className="block text-accent">— уже посчитано.</span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-base leading-7 text-ink-muted sm:text-lg sm:leading-8">
            Добавьте места, дорогу и время события. Маршрут сам соберётся в точный план — от первых сборов до прибытия.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => createTrip()} className="ozon-btn-primary group min-h-[52px] px-5 text-[15px]">
              Создать маршрут
              <ArrowRight size={17} className="transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button type="button" onClick={() => createDemoTrip()} className="ozon-btn-secondary min-h-[52px] px-5 text-[15px]">
              <Play size={16} />
              Посмотреть демо
            </button>
          </div>
          <div className="mt-5 flex items-center gap-2 text-xs text-ink-muted">
            <ShieldCheck size={15} className="text-positive" />
            Без регистрации · данные остаются на этом устройстве
          </div>

          {trips.length > 0 && (
            <section className="mt-9 border-t border-line pt-6" aria-labelledby="my-trips-title">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="my-trips-title" className="text-sm font-semibold text-ink">Мои поездки</h2>
                <span className="text-xs text-ink-muted tnum">{trips.length}</span>
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {trips.map((trip) => {
                  const readiness = getTripReadiness(trip)
                  return (
                    <div key={trip.id} className="group flex items-center gap-2 rounded-2xl transition-colors hover:bg-surface-glass">
                      <button type="button" onClick={() => setActiveTrip(trip.id)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left">
                        <ReadinessRing percent={readiness.percent} size={36} strokeWidth={3} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{trip.title || 'Поездка'}</span>
                          <span className="mt-0.5 block text-xs text-ink-muted">{trip.routes.length} {trip.routes.length === 1 ? 'точка' : 'точки'} · готовность {readiness.percent}%</span>
                        </span>
                        <ArrowRight size={15} className="text-ink-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                      </button>
                      <button type="button" onClick={() => handleDeleteTrip(trip.id, trip.title || 'Поездка')} className="icon-button mr-1 text-ink-dim hover:bg-danger-soft hover:text-danger" aria-label={`Удалить поездку ${trip.title || ''}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          <button type="button" onClick={() => setShowTemplates(!showTemplates)} className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl px-1 text-sm font-medium text-ink-muted transition-colors hover:text-accent" aria-expanded={showTemplates}>
            <Compass size={16} />
            {showTemplates ? 'Скрыть шаблоны' : 'Начать с готового шаблона'}
            <ChevronDown size={14} className={`transition-transform ${showTemplates ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence initial={false}>
            {showTemplates && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
                <div className="pt-3"><TemplateCards onSelect={(templateId) => createTripFromTemplate(templateId)} /></div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1] }} className="pb-5 lg:pb-0">
          <RoutePreview />
        </motion.div>
      </div>
    </main>
  )
}
