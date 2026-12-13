import { AnimatePresence, motion } from 'framer-motion'
import { MapPin, Plus, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { TimelineItem } from '../Timeline/TimelineItem'
import { TransitionTimelineItem } from '../Timeline/TransitionTimelineItem'
import { CheckpointCard } from '../Cards/CheckpointCard'
import { TransitionCard } from '../Cards/TransitionCard'
import { POINT_TYPES } from '../../constants/themes'
import { getRouteTimingInsights } from '../../utils/timeUtils'

export function TimelineView() {
  const [dismissedConflict, setDismissedConflict] = useState(false)
  const {
    trips,
    activeTripId,
    addRoute,
    updateRoute,
    deleteRoute,
    deleteTrip,
    toggleRouteLock,
    setPointType,
    setRouteColorTheme,
    checkTimeConflicts,
    collapsedRoutes,
    toggleCollapseRoute,
  } = useTripStore()
  const { showConfirm } = useModalStore()

  const activeTrip = trips.find((t) => t.id === activeTripId)

  if (!activeTrip) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center py-16 px-6 text-center bg-white rounded-card border border-dashed border-ozon-line"
      >
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-ozon-accent flex items-center justify-center mb-4">
          <MapPin size={26} />
        </div>
        <h3 className="text-base font-semibold text-ozon-text-primary mb-1.5">
          Спланируйте первую поездку
        </h3>
        <p className="text-sm text-ozon-text-secondary max-w-sm">
          Нажмите «Новая поездка», добавьте точки и выберите транспорт — приложение рассчитает время выезда или прибытия.
        </p>
      </motion.div>
    )
  }

  const routes = activeTrip.routes || []
  const hasStartRoute = routes.some((r) => r.pointType === POINT_TYPES.start)
  const hasFinishRoute = routes.some((r) => r.pointType === POINT_TYPES.finish)
  const conflicts = checkTimeConflicts(activeTripId)
  const timingInsights = getRouteTimingInsights(routes)
  const hasDeadlineConflict = conflicts.some((id) => timingInsights[routes.findIndex((route) => route.id === id)]?.hasConflict)

  const handleResetTrip = () => {
    showConfirm(
      'Сбросить маршрут?',
      'Это действие нельзя отменить. Все точки маршрута будут удалены.',
      () => deleteTrip(activeTripId)
    )
  }

  return (
    <div className="space-y-3">
      {conflicts.length > 0 && !dismissedConflict && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 p-4 rounded-inner bg-amber-50 border border-amber-200 text-amber-900"
        >
          <TriangleAlert size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 text-xs leading-relaxed">
            <strong className="block font-semibold mb-0.5">
              {hasDeadlineConflict ? 'Не хватает времени до жёсткого дедлайна' : 'Обнаружен конфликт времени'}
            </strong>
            {hasDeadlineConflict
              ? 'Одна из остановок превышает допустимое время. Откройте отмеченную точку — там указаны максимум и перерасход.'
              : 'Прибытие в отмеченную точку раньше, чем возможно отправление из предыдущей. Проверьте длительность переездов или смените режим расчёта.'}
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

      <div className="flex flex-col relative">
        <AnimatePresence initial={false}>
          {routes.map((route, index) => {
            const isFirst = index === 0
            const isLast = index === routes.length - 1
            const hasConflict = conflicts.includes(route.id)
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
                      tripId={activeTripId}
                      isFirst={isFirst}
                      isLast={isLast}
                      hasStartRoute={hasStartRoute}
                      hasFinishRoute={hasFinishRoute}
                      onStartRoute={(tripId, routeId) => setPointType(tripId, routeId, POINT_TYPES.start)}
                      onFinishRoute={(tripId, routeId) => setPointType(tripId, routeId, POINT_TYPES.finish)}
                      onPointTypeChange={(tripId, routeId, pointType) => setPointType(tripId, routeId, pointType)}
                      onAddRouteBefore={(tripId, refId) => addRoute(tripId, {}, refId, 'before')}
                      onAddRouteAfter={(tripId, refId) => addRoute(tripId, {}, refId, 'after')}
                      onDelete={deleteRoute}
                      onToggleLock={toggleRouteLock}
                      onUpdate={updateRoute}
                      onColorThemeChange={setRouteColorTheme}
                      hasConflict={hasConflict}
                      timingInsight={timingInsight}
                      isCollapsed={isCollapsed}
                      onToggleCollapse={() => toggleCollapseRoute(route.id)}
                    />
                  </div>
                </div>

                {!isLast && (
                  <div className="flex gap-2.5 sm:gap-4 items-center">
                    <div className="w-14 sm:w-20 flex-shrink-0 flex flex-col items-center">
                      <TransitionTimelineItem
                        transportType={route.transportType || 'walking'}
                        travelDuration={route.travelDuration}
                      />
                    </div>
                    <div className="flex-1 min-w-0 py-0.5">
                      <TransitionCard
                        fromRoute={route}
                        toRoute={routes[index + 1]}
                        tripId={activeTripId}
                        onUpdate={updateRoute}
                        isTravelDurationFixed={route.fixedField?.includes('travelDuration') || false}
                        isCollapsed={isCollapsed}
                        onToggleCollapse={() => toggleCollapseRoute(route.id)}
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
        onClick={() => addRoute(activeTripId, { destination: { name: '' } })}
        className="w-full mt-2 py-3.5 rounded-card border border-dashed border-ozon-dotBorder bg-white/50 text-sm font-semibold text-ozon-accent hover:bg-white hover:border-ozon-accent transition-all flex items-center justify-center gap-2"
      >
        <Plus size={16} />
        Добавить точку в конец маршрута
      </button>
    </div>
  )
}
