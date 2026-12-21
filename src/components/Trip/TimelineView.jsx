import { AnimatePresence, motion } from 'framer-motion'
import { Compass, PlayCircle, Plus, RotateCcw, Sparkles, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { TimelineItem } from '../Timeline/TimelineItem'
import { TransitionTimelineItem } from '../Timeline/TransitionTimelineItem'
import { CheckpointCard } from '../Cards/CheckpointCard'
import { TransitionCard } from '../Cards/TransitionCard'
import { TemplateCards } from './TemplatePicker'
import { POINT_TYPES } from '../../constants/themes'
import { formatDuration, getRouteFeasibility, getRouteTimeConflict, getRouteTimingInsights } from '../../utils/timeUtils'
import { getConflictSuggestions } from '../../lib/conflictSuggestions'
import { scrollToCheckpoint } from '../../lib/scrollTo'
import { useNow } from '../../hooks/useNow'

export function TimelineView() {
  const [dismissedConflict, setDismissedConflict] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [dismissedDemoHint, setDismissedDemoHint] = useState(false)
  const [showConflictOptions, setShowConflictOptions] = useState(false)
  const now = useNow()
  const {
    trips,
    activeTripId,
    addRoute,
    updateRoute,
    deleteRoute,
    deleteTrip,
    createTripFromTemplate,
    createDemoTrip,
    shiftTrip,
    toggleRouteLock,
    setPointType,
    setRouteColorTheme,
    checkTimeConflicts,
    collapsedRoutes,
    pinRouteField,
    undoLastDelete,
  } = useTripStore()
  const { showConfirm, showToast } = useModalStore()

  const activeTrip = trips.find((t) => t.id === activeTripId)

  if (!activeTrip) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-card border border-ozon-line p-5 sm:p-8 shadow-card"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-ozon-accent flex items-center justify-center mb-3">
            <Sparkles size={24} />
          </div>
          <h3 className="text-lg font-bold text-ozon-text-primary mb-1.5">
            Во сколько выйти, чтобы успеть?
          </h3>
          <p className="text-sm text-ozon-text-secondary max-w-md leading-relaxed">
            Карты подскажут, сколько ехать. Мы рассчитаем, когда собираться и выходить —
            с учётом расписаний транспорта, пересадок и запаса перед событием.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[10px] font-medium text-ozon-text-secondary">
            {['Расписание и ожидание', 'Закрепление времени', 'Заметки и бюджет', 'Чек-лист'].map((feature) => (
              <span key={feature} className="px-2 py-1 rounded-full bg-ozon-card-gray border border-ozon-line">
                {feature}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => createDemoTrip()}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-inner bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
        >
          <PlayCircle size={16} />
          Открыть демо-маршрут со всеми возможностями
        </button>
        <p className="mt-2 text-center text-[11px] text-ozon-text-secondary">
          На завтра: расписание автобуса, закреплённое время, заметки, бюджет и чек-лист
        </p>

        <button
          type="button"
          onClick={() => setShowTemplates(!showTemplates)}
          className="mt-3 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-inner text-xs font-medium text-ozon-text-secondary hover:text-ozon-accent transition-colors"
        >
          <Compass size={13} />
          {showTemplates ? 'Скрыть шаблоны' : 'Или начать с готового шаблона'}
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
    )
  }

  const isDemoTrip = activeTrip.isDemo || (activeTrip.title || '').startsWith('Демо:')

  const routes = activeTrip.routes || []
  const hasStartRoute = routes.some((r) => r.pointType === POINT_TYPES.start)
  const hasFinishRoute = routes.some((r) => r.pointType === POINT_TYPES.finish)
  const conflicts = checkTimeConflicts(activeTripId)
  const timingInsights = getRouteTimingInsights(routes)
  const hasDeadlineConflict = conflicts.some((id) => timingInsights[routes.findIndex((route) => route.id === id)]?.hasConflict)
  const direction = activeTrip.calcDirection || 'forward'
  const suggestions = conflicts.length > 0 ? getConflictSuggestions(routes, timingInsights, direction) : null
  const feasibility = getRouteFeasibility(routes, { direction, now })

  const anchorShiftButton = suggestions && (
    <button
      type="button"
      onClick={() => shiftTrip(activeTripId, suggestions.anchorShiftMinutes)}
      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
        suggestions.stayFix
          ? 'bg-white border border-amber-300 text-amber-900 hover:border-amber-500'
          : 'bg-amber-600 text-white hover:bg-amber-700'
      }`}
    >
      {direction === 'backward'
        ? `Перенести дедлайн на ${suggestions.anchorShiftMinutes} мин позже`
        : `Выехать на ${Math.abs(suggestions.anchorShiftMinutes)} мин раньше`}
    </button>
  )

  const getFeasibilityConflict = (index) => {
    if (!feasibility.hasConflict || feasibility.conflictingRouteIndex !== index) return null
    const startTime = routes[0]?.dates?.startTime || '--:--'
    const shortfall = formatDuration(feasibility.shortfallMinutes)
    if (feasibility.reason === 'past') {
      return { message: `Маршрут не помещается: время выхода ${startTime} уже прошло (не хватает ${shortfall}).` }
    }
    if (feasibility.reason === 'lower-bound') {
      return { message: `Время выхода ${startTime} раньше 05:00 — сократите пребывание или сдвиньте событие позже.` }
    }
    if (feasibility.reason === 'pinned-time') {
      const conflict = getRouteTimeConflict(routes, index)
      const fieldLabel = conflict?.field === 'arrival' ? 'Прибытие' : 'Отправление'
      return { message: `${fieldLabel} закреплено на ${shortfall} раньше, чем позволяет маршрут. Опоздание — ${shortfall}.`, field: conflict?.field }
    }
    if (feasibility.reason === 'travel-order') {
      return { message: `Прибытие на ${shortfall} раньше отправления из предыдущей точки.`, field: 'arrival' }
    }
    return { message: `Не хватает ${shortfall} до жёсткого дедлайна.` }
  }

  const handleResetTrip = () => {
    showConfirm(
      'Сбросить маршрут?',
      'Все точки маршрута будут удалены. После сброса можно нажать «Отменить» в уведомлении.',
      () => {
        deleteTrip(activeTripId)
        showToast('Маршрут удалён', { label: 'Отменить', onClick: undoLastDelete }, 6000)
      }
    )
  }

  return (
    <div className="space-y-3">
      {isDemoTrip && !dismissedDemoHint && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 p-4 rounded-inner bg-blue-50 border border-blue-100 text-blue-900"
        >
          <Sparkles size={18} className="text-ozon-accent flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-xs leading-relaxed">
            <strong className="block font-semibold mb-1">Это демо-маршрут — попробуйте механики</strong>
            <ul className="space-y-1">
              <li><span className="font-semibold">Закрепление времени:</span> «Кофейня» закреплена — снимите замок в её карточке или измените время.</li>
              <li><span className="font-semibold">Пересчёт:</span> поменяйте длительность пребывания или время события — остальные точки пересчитаются сами.</li>
              <li><span className="font-semibold">Расписание, заметки и бюджет:</span> раскройте переезд или карточку точки, чтобы увидеть интервалы, ожидание, заметки и стоимость.</li>
              <li><span className="font-semibold">Сводка:</span> нажмите на предупреждение или чип остановки — страница прокрутит к нужной точке.</li>
            </ul>
          </div>
          <button type="button" onClick={() => setDismissedDemoHint(true)} className="text-ozon-accent hover:text-blue-800" aria-label="Закрыть подсказку">
            <X size={15} />
          </button>
        </motion.div>
      )}
      {conflicts.length > 0 && !dismissedConflict && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 p-4 rounded-inner bg-amber-50 border border-amber-200 text-amber-900"
        >
          <TriangleAlert size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-xs leading-relaxed">
            <button
              type="button"
              onClick={() => scrollToCheckpoint(suggestions?.conflictRouteId)}
              className="block font-semibold mb-0.5 text-left hover:underline underline-offset-2"
              title="Перейти к проблемной точке"
            >
              {hasDeadlineConflict
                ? `К опозданию ведёт: ${suggestions?.conflictRouteName}`
                : suggestions
                  ? `Конфликт: ${suggestions.conflictRouteName}`
                  : 'Обнаружен конфликт времени'}
            </button>
            {suggestions
              ? `Опоздание — ${formatDuration(suggestions.shortfallMinutes)}.${suggestions.stayFix ? ' Можно исправить маршрут одним нажатием:' : ''}`
              : 'Прибытие в отмеченную точку раньше, чем возможно отправление из предыдущей. Проверьте длительность переездов или смените режим расчёта.'}
            {suggestions && (
              <div className="flex gap-1.5 flex-wrap mt-2">
                {suggestions.stayFix && (
                  <button
                    type="button"
                    onClick={() => updateRoute(activeTripId, suggestions.stayFix.routeId, { stayDuration: suggestions.stayFix.newStayMinutes })}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-medium hover:bg-amber-700 transition-colors"
                  >
                    Сократить «{suggestions.stayFix.routeName}» на {suggestions.stayFix.reductionMinutes} мин
                    {suggestions.stayFix.fullyResolves ? '' : ' (частично)'}
                  </button>
                )}
                {!suggestions.stayFix && anchorShiftButton}
                {suggestions.stayFix && !showConflictOptions && (
                  <button
                    type="button"
                    onClick={() => setShowConflictOptions(true)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 text-[11px] font-medium hover:border-amber-500 transition-colors"
                  >
                    Ещё варианты
                  </button>
                )}
                {suggestions.stayFix && showConflictOptions && anchorShiftButton}
              </div>
            )}
          </div>
          <button type="button" onClick={() => setDismissedConflict(true)} className="text-amber-600 hover:text-amber-900">
            <X size={15} />
          </button>
        </motion.div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-widest text-ozon-text-secondary">
          Маршрут · {routes.length} {routes.length === 1 ? 'точка' : routes.length < 5 ? 'точки' : 'точек'}
        </h2>
        {routes.length > 0 && (
          <button
            type="button"
            onClick={handleResetTrip}
            className="flex items-center gap-1.5 text-[11px] font-medium text-ozon-text-secondary hover:text-red-600 transition-colors py-1"
          >
            <RotateCcw size={12} />
            Сбросить
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          const newRoute = addRoute(activeTripId, { destination: { name: '' } }, routes[0]?.id, 'before')
          if (newRoute) setPointType(activeTripId, newRoute.id, POINT_TYPES.start)
        }}
        className="w-full mb-2 py-2.5 rounded-inner border border-dashed border-ozon-dotBorder bg-white/50 text-xs font-semibold text-ozon-accent hover:bg-white hover:border-ozon-accent transition-all flex items-center justify-center gap-1.5"
      >
        <Plus size={14} />
        Добавить в начало маршрута
      </button>

      <div className="flex flex-col relative">
        <AnimatePresence initial={false}>
          {routes.map((route, index) => {
            const isFirst = index === 0
            const isLast = index === routes.length - 1
            const feasibilityConflict = getFeasibilityConflict(index)
            const hasConflict = conflicts.includes(route.id) || Boolean(feasibilityConflict)
            const isCollapsed = !!collapsedRoutes[route.id]
            const timingInsight = timingInsights[index]

            return (
              <div key={`route-${route.id}`}>
                <div className="flex gap-2.5 sm:gap-4 items-stretch">
                  <div className="w-14 sm:w-20 flex-shrink-0 relative">
                    <TimelineItem
                      route={route}
                      isLast={isLast}
                      hasConflict={hasConflict}
                    />
                  </div>

                  <div className="flex-1 min-w-0 pb-1">
                    <CheckpointCard
                      route={route}
                      routes={routes}
                      routeIndex={index}
                      tripId={activeTripId}
                      isFirst={isFirst}
                      isLast={isLast}
                      hasStartRoute={hasStartRoute}
                      hasFinishRoute={hasFinishRoute}
                      onStartRoute={(tripId, routeId) => setPointType(tripId, routeId, POINT_TYPES.start)}
                      onFinishRoute={(tripId, routeId) => setPointType(tripId, routeId, POINT_TYPES.finish)}
                      onPointTypeChange={(tripId, routeId, pointType) => setPointType(tripId, routeId, pointType)}
                      onDelete={deleteRoute}
                      onUndoDelete={undoLastDelete}
                      onToggleLock={toggleRouteLock}
                      onPinField={pinRouteField}
                      onUpdate={updateRoute}
                      onColorThemeChange={setRouteColorTheme}
                      hasConflict={hasConflict}
                      feasibilityConflict={feasibilityConflict}
                      direction={direction}
                      timingInsight={timingInsight}
                      isCollapsed={isCollapsed}
                    />
                  </div>
                </div>

                {!isLast && (
                  <div className="flex gap-2.5 sm:gap-4 items-center">
                    <div className="w-14 sm:w-20 flex-shrink-0 flex flex-col items-center">
                      <TransitionTimelineItem
                        transportType={route.transportType || 'walking'}
                      />
                    </div>
                    <div className="flex-1 min-w-0 py-0.5">
                      <TransitionCard
                        fromRoute={route}
                        toRoute={routes[index + 1]}
                        tripId={activeTripId}
                        currency={activeTrip.currency || '₽'}
                        onUpdate={updateRoute}
                        onAddRouteBetween={() => addRoute(activeTripId, {}, routes[index + 1].id, 'before')}
                        isTravelDurationFixed={route.fixedField?.includes('travelDuration') || false}
                        isCollapsed={isCollapsed}
                        />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={() => {
          const newRoute = addRoute(activeTripId, { destination: { name: '' } })
          if (newRoute) setPointType(activeTripId, newRoute.id, POINT_TYPES.finish)
        }}
        className="w-full mt-2 py-2.5 rounded-inner border border-dashed border-ozon-dotBorder bg-white/50 text-xs font-semibold text-ozon-accent hover:bg-white hover:border-ozon-accent transition-all flex items-center justify-center gap-1.5"
      >
        <Plus size={14} />
        Добавить точку в конец маршрута
      </button>
    </div>
  )
}
