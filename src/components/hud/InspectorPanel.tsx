import { useCallback, useMemo } from 'react'
import { ArrowRight, GitBranch, Trash2, Unlink, X } from 'lucide-react'
import { POINT_TYPES } from '../../constants/themes'
import type { Route, Trip } from '../../types'
import type { Selection } from '../../types/canvas'
import { getEdgeId } from '../../types/canvas'
import {
  getRouteFeasibility,
  getRouteTimingInsights,
  hasEventTimeError,
} from '../../utils/timeUtils'
import {
  getEdgeDescriptor,
  resolveAlternatives,
} from '../../lib/alternatives'
import { getFeasibilityConflict } from '../../lib/routeStatus'
import { scrollToCheckpoint } from '../../lib/scrollTo'
import { useNow } from '../../hooks/useNow'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { CheckpointEditor } from '../Cards/CheckpointEditor'
import { TransitionEditor, type TransitionLegKind } from '../Cards/TransitionEditor'

interface InspectorPanelProps {
  trip: Trip
  selection: Selection
  onSelect: (selection: Selection) => void
  onClose: () => void
}

export function InspectorPanel({ trip, selection, onSelect, onClose }: InspectorPanelProps) {
  const now = useNow()
  const routes = trip.routes
  const direction = trip.calcDirection || 'forward'
  const addAlternative = useTripStore((state) => state.addAlternative)
  const deleteAlternative = useTripStore((state) => state.deleteAlternative)
  const detachRoute = useTripStore((state) => state.detachRoute)
  const undoLastDelete = useTripStore((state) => state.undoLastDelete)
  const { showConfirm, showToast } = useModalStore()

  const mainInsights = useMemo(() => getRouteTimingInsights(routes), [routes])
  const mainFeasibility = useMemo(
    () => getRouteFeasibility(routes, { direction, now }),
    [routes, direction, now]
  )
  const resolvedAlternatives = useMemo(() => resolveAlternatives(trip), [trip])

  let route: Route | null = null
  let previewRoutes: Route[] = routes
  let previewIndex = -1
  let previewInsights = mainInsights
  let previewFeasibility = mainFeasibility
  let routeTitle = ''
  let isDetachedRoute = false
  let altRouteContext: { id: string; name: string; routeIndex: number } | null = null
  let altContextName: string | null = null

  let fromRoute: Route | null = null
  let toRoute: Route | null = null
  let edgeAltId: string | undefined
  let edgeAltName: string | undefined
  let legKind: TransitionLegKind = 'main'
  let mainEdge: { forkRouteId: string; joinRouteId: string } | null = null

  if (selection.kind === 'route') {
    const mainIndex = routes.findIndex((item) => item.id === selection.id)
    if (mainIndex >= 0) {
      route = routes[mainIndex]
      previewIndex = mainIndex
      routeTitle = route.pointType === POINT_TYPES.start
        ? 'Точка старта'
        : route.pointType === POINT_TYPES.finish
          ? 'Финишная точка'
          : 'Остановка'
      if (mainIndex < routes.length - 1) {
        mainEdge = { forkRouteId: route.id, joinRouteId: routes[mainIndex + 1].id }
      } else if (mainIndex > 0) {
        mainEdge = { forkRouteId: routes[mainIndex - 1].id, joinRouteId: route.id }
      }
    } else {
      const detachedRoute = (trip.detachedRoutes || []).find((item) => item.id === selection.id)
      if (detachedRoute) {
        route = detachedRoute
        previewRoutes = [detachedRoute]
        previewIndex = 0
        previewInsights = [null]
        previewFeasibility = {
          hasConflict: false,
          shortfallMinutes: 0,
          conflictingRouteIndex: -1,
          reason: null,
        }
        routeTitle = 'Вне маршрута'
        isDetachedRoute = true
      } else {
        const resolved = resolvedAlternatives.find((item) =>
          item.routes.some((altRoute) => altRoute.id === selection.id)
        )
        if (resolved) {
          const localIndex = resolved.routes.findIndex((item) => item.id === selection.id)
          route = resolved.routes[localIndex] || null
          previewRoutes = resolved.chain
          previewIndex = resolved.forkIndex + 1 + localIndex
          previewInsights = getRouteTimingInsights(resolved.chain)
          previewFeasibility = getRouteFeasibility(resolved.chain, { direction, now })
          routeTitle = resolved.alternative.name
          altRouteContext = {
            id: resolved.alternative.id,
            name: resolved.alternative.name,
            routeIndex: localIndex,
          }
          altContextName = resolved.alternative.name
        }
      }
    }
  } else {
    const descriptor = getEdgeDescriptor(trip, selection.id)
    if (descriptor?.kind === 'main') {
      const edgeIndex = routes.findIndex((item, index) =>
        index < routes.length - 1 && getEdgeId(item.id, routes[index + 1].id) === selection.id
      )
      if (edgeIndex >= 0) {
        fromRoute = routes[edgeIndex]
        toRoute = routes[edgeIndex + 1]
        routeTitle = 'Переезд'
        mainEdge = { forkRouteId: fromRoute.id, joinRouteId: toRoute.id }
      }
    } else if (descriptor) {
      const resolved = resolvedAlternatives.find((item) => item.alternative.id === descriptor.alternativeId)
      if (resolved) {
        edgeAltId = resolved.alternative.id
        edgeAltName = resolved.alternative.name
        altContextName = resolved.alternative.name
        routeTitle = resolved.alternative.name
        if (descriptor.kind === 'alt-fork') {
          fromRoute = resolved.entryRoute
          toRoute = resolved.routes[0] || null
          legKind = 'alt-entry'
        } else if (descriptor.kind === 'alt-internal') {
          fromRoute = resolved.routes.find((item) => item.id === descriptor.sourceId) || null
          toRoute = resolved.routes.find((item) => item.id === descriptor.targetId) || null
          legKind = 'alt-internal'
        } else {
          fromRoute = resolved.routes.find((item) => item.id === descriptor.sourceId) || null
          toRoute = resolved.joinRoute
          legKind = 'alt-exit'
        }
      }
    }
  }

  const handleRouteCreated = useCallback((routeId: string) => {
    onSelect({ kind: 'route', id: routeId })
    window.setTimeout(() => scrollToCheckpoint(routeId), 100)
  }, [onSelect])

  const handleBranchAlternative = () => {
    if (!mainEdge) return
    const created = addAlternative(trip.id, mainEdge.forkRouteId, mainEdge.joinRouteId)
    const firstRoute = created?.routes[0]
    if (!created || !firstRoute) return
    onSelect({ kind: 'route', id: firstRoute.id })
    window.setTimeout(() => scrollToCheckpoint(firstRoute.id), 100)
    showToast(`Альтернатива «${created.name}» добавлена — перекрепите ветку или измените её точки`)
  }

  const handleDeleteAlternative = (alternativeId: string, alternativeName: string) => {
    showConfirm(
      'Удалить альтернативу?',
      `Альтернативный путь «${alternativeName}» будет удалён. После удаления можно нажать «Отменить» в уведомлении.`,
      () => {
        deleteAlternative(trip.id, alternativeId)
        onClose()
        showToast('Альтернатива удалена', { label: 'Отменить', onClick: undoLastDelete }, 6000)
      },
      { confirmLabel: 'Удалить', tone: 'danger' }
    )
  }

  const handleDeleteConnection = () => {
    if (route || !fromRoute || !toRoute || edgeAltId) return
    const fromName = fromRoute.destination.name || 'Точка'
    const toName = toRoute.destination.name || 'Точка'
    showConfirm(
      'Удалить связь?',
      `Связь «${fromName} → ${toName}» будет удалена. Карточка «${toName}» останется на канвасе вне маршрута — её можно вставить обратно, соединив порт с нужной точкой.`,
      () => {
        const detached = detachRoute(trip.id, toRoute.id)
        if (!detached) return
        showToast(`Точка «${toName}» вне маршрута`, { label: 'Отменить', onClick: undoLastDelete }, 6000)
      },
      { confirmLabel: 'Удалить связь', tone: 'danger' }
    )
  }

  const activeAlternativeId = altRouteContext?.id || edgeAltId || null

  if (!route && !(fromRoute && toRoute)) return null

  const feasibilityConflict = route
    ? getFeasibilityConflict(previewRoutes, previewFeasibility, previewIndex)
    : null

  return (
    <aside
      className="glass-panel flex max-h-[58dvh] w-[min(384px,calc(100vw-16px))] flex-col overflow-hidden animate-sheet-up md:max-h-[calc(100dvh-100px)]"
      aria-label={route ? routeTitle : 'Переезд'}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2 min-w-0 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">
          {altContextName && <GitBranch size={12} className="flex-shrink-0 text-amber-300" />}
          <span className="truncate">{routeTitle || 'Переезд'}</span>
          {route && !altRouteContext && <span className="text-ink-dim">· {previewIndex + 1} из {routes.length}</span>}
          {altRouteContext && (
            <span className="text-amber-200/70 normal-case tracking-normal">
              · точка {altRouteContext.routeIndex + 1}
            </span>
          )}
          {fromRoute && toRoute && (
            <>
              <span className="text-ink-dim">·</span>
              <span className="tnum normal-case tracking-normal text-ink-muted">
                {fromRoute.dates.endTime || '--:--'} <ArrowRight size={10} className="inline" /> {toRoute.dates.startTime || '--:--'}
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-white/[0.06] transition-colors flex-shrink-0"
          aria-label="Закрыть инспектор"
        >
          <X size={15} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {route && altRouteContext && (
          <CheckpointEditor
            tripId={trip.id}
            route={route}
            routes={previewRoutes}
            routeIndex={previewIndex}
            direction={direction}
            timingInsight={previewInsights[previewIndex] ?? null}
            feasibilityConflict={feasibilityConflict}
            alternativeId={altRouteContext.id}
            alternativeName={altRouteContext.name}
            alternativeRouteIndex={altRouteContext.routeIndex}
          />
        )}
        {route && !altRouteContext && (
          <CheckpointEditor
            tripId={trip.id}
            route={route}
            routes={previewRoutes}
            routeIndex={previewIndex}
            direction={direction}
            timingInsight={previewInsights[previewIndex] ?? null}
            feasibilityConflict={feasibilityConflict}
            isDetached={isDetachedRoute}
          />
        )}
        {!route && fromRoute && toRoute && (
          <TransitionEditor
            tripId={trip.id}
            fromRoute={fromRoute}
            toRoute={toRoute}
            currency={trip.currency || '₽'}
            alternativeId={edgeAltId}
            alternativeName={edgeAltName}
            legKind={legKind}
            onRouteCreated={handleRouteCreated}
          />
        )}
      </div>

      {route && hasEventTimeError(previewRoutes, direction) && previewIndex === previewRoutes.length - 1 && !altRouteContext && (
        <div className="border-t border-line px-4 py-2 text-[10px] text-amber-200/90 bg-warning-soft">
          Без времени события расчёт в режиме «К прибытию» отключён.
        </div>
      )}

      <div className="border-t border-line px-4 py-2.5 flex items-center justify-between gap-2">
        {activeAlternativeId ? (
          <>
            <span className="inline-flex items-center gap-1.5 truncate text-[11px] font-medium text-amber-200">
              <GitBranch size={12} className="flex-shrink-0" />
              {altContextName || 'Альтернатива'}
            </span>
            <button
              type="button"
              onClick={() => handleDeleteAlternative(activeAlternativeId, altContextName || 'вариант')}
              className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-danger-soft px-2 py-1.5 text-[10px] font-semibold text-rose-200 hover:bg-danger/25 transition-colors flex-shrink-0"
            >
              <Trash2 size={11} />
              Удалить
            </button>
          </>
        ) : isDetachedRoute ? (
          <span className="inline-flex items-center gap-1.5 text-[10px] leading-snug text-ink-dim">
            <Unlink size={11} className="flex-shrink-0 text-sky-300" />
            Соедините порт карточки с точкой маршрута, чтобы вставить её обратно
          </span>
        ) : mainEdge ? (
          <>
            <span className="text-[10px] leading-snug text-ink-dim">
              {route
                ? 'Создайте объезд между этой и соседней точкой'
                : 'Перекрепите конец стрелки или создайте объезд'}
            </span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {!route && (
                <button
                  type="button"
                  onClick={handleDeleteConnection}
                  className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-danger-soft px-2 py-1.5 text-[10px] font-semibold text-rose-200 hover:bg-danger/25 transition-colors"
                  title="Удалить связь, оставив карточку вне маршрута"
                >
                  <Unlink size={11} />
                  Удалить связь
                </button>
              )}
              <button
                type="button"
                onClick={handleBranchAlternative}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20 hover:border-amber-300/60 transition-colors flex-shrink-0"
                title="Создать альтернативный путь между этими точками"
              >
                <GitBranch size={11} />
                Альтернатива
              </button>
            </div>
          </>
        ) : (
          <span className="text-[10px] text-ink-dim">
            {route ? 'Потяните конец стрелки на карточке, чтобы перекрепить участок' : ''}
          </span>
        )}
      </div>
    </aside>
  )
}
