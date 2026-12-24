import { useCallback } from 'react'
import { useTripStore } from '../store/useTripStore'
import { POINT_TYPES } from '../constants/themes'
import type { CanvasPosition, Route, Trip } from '../types'

export type DockRouteKind = 'start' | 'stop' | 'finish'

export const DOCK_DRAG_MIME = 'application/x-tp-route'

export interface InsertablePoint {
  name: string
  stayMinutes: number
}

export function useRouteInsertion(trip: Trip, onAddRoute: (routeId: string) => void) {
  const addRoute = useTripStore((state) => state.addRoute)
  const setPointType = useTripStore((state) => state.setPointType)
  const insertRouteOnEdge = useTripStore((state) => state.insertRouteOnEdge)

  const addStart = useCallback(() => {
    const created = addRoute(trip.id, { destination: { name: '' } }, trip.routes[0]?.id ?? null, 'before')
    if (!created) return
    setPointType(trip.id, created.id, POINT_TYPES.start)
    onAddRoute(created.id)
  }, [addRoute, setPointType, trip.id, trip.routes, onAddRoute])

  const addStop = useCallback(() => {
    const lastRoute = trip.routes[trip.routes.length - 1]
    const insertsBeforeFinish = lastRoute?.pointType === POINT_TYPES.finish
    const created = insertsBeforeFinish
      ? addRoute(trip.id, { destination: { name: '' }, stayDuration: 60 }, lastRoute.id, 'before')
      : addRoute(trip.id, { destination: { name: '' } })
    if (!created) return
    if (!insertsBeforeFinish) setPointType(trip.id, created.id, POINT_TYPES.finish)
    onAddRoute(created.id)
  }, [addRoute, setPointType, trip.id, trip.routes, onAddRoute])

  const addFinish = useCallback(() => {
    const created = addRoute(trip.id, { destination: { name: '' } })
    if (!created) return
    setPointType(trip.id, created.id, POINT_TYPES.finish)
    onAddRoute(created.id)
  }, [addRoute, setPointType, trip.id, onAddRoute])

  const addAfter = useCallback((refRouteId: string): Route | null => {
    const refRoute = trip.routes.find((route) => route.id === refRouteId)
    const created = addRoute(trip.id, { destination: { name: '' }, stayDuration: 60 }, refRouteId, 'after')
    if (!created) return null
    if (refRoute?.pointType === 'finish') setPointType(trip.id, created.id, 'finish')
    return created
  }, [addRoute, setPointType, trip.id, trip.routes])

  const addAt = useCallback((kind: DockRouteKind) => {
    if (kind === 'start') addStart()
    else if (kind === 'finish') addFinish()
    else addStop()
  }, [addStart, addFinish, addStop])

  const addPoints = useCallback((points: InsertablePoint[]): string | null => {
    if (points.length === 0) return null
    const last = trip.routes[trip.routes.length - 1]
    const hasFinish = last?.pointType === 'finish'
    let prevId: string | null = null
    let firstCreatedId: string | null = null
    for (const point of points) {
      const draft = { destination: { name: point.name }, stayDuration: point.stayMinutes }
      const created: Route | null = prevId
        ? addRoute(trip.id, draft, prevId, 'after')
        : hasFinish
          ? addRoute(trip.id, draft, last.id, 'before')
          : addRoute(trip.id, draft)
      if (!created) break
      prevId = created.id
      firstCreatedId = firstCreatedId || created.id
    }
    if (firstCreatedId) onAddRoute(firstCreatedId)
    return firstCreatedId
  }, [addRoute, trip.id, trip.routes, onAddRoute])

  const addBetween = useCallback((
    sourceId: string,
    targetId: string,
    position?: CanvasPosition
  ): Route | null => {
    const created = addRoute(trip.id, { destination: { name: '' }, stayDuration: 60 })
    if (!created) return null
    insertRouteOnEdge(trip.id, created.id, sourceId, targetId, position || { x: 0, y: 0 })
    return created
  }, [addRoute, insertRouteOnEdge, trip.id])

  return { addStart, addStop, addFinish, addAt, addBetween, addAfter, addPoints }
}
