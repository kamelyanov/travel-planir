import { POINT_TYPES } from '../constants/themes'
import type { FixedField, PointType, Route } from '../types'

function convertPointType(route: Route, desired: PointType, preserveStayOnFinish: boolean): Route {
  if (route.pointType === desired) return route
  const wasFinish = route.pointType === POINT_TYPES.finish
  let fixedField: FixedField[] = [...(route.fixedField || [])]
  if (route.pointType === POINT_TYPES.start) fixedField = fixedField.filter((field) => field !== 'departure')
  if (wasFinish) fixedField = fixedField.filter((field) => field !== 'arrival')

  const keepStay = preserveStayOnFinish && route.pointType === POINT_TYPES.normal
  return {
    ...route,
    pointType: desired,
    colorTheme: desired === POINT_TYPES.normal
      ? (route.colorTheme === 'gray' ? 'white' : route.colorTheme)
      : 'gray',
    stayDuration: desired === POINT_TYPES.finish && !keepStay ? 0 : route.stayDuration,
    fixedField,
    eventDate: wasFinish && desired !== POINT_TYPES.finish ? '' : route.eventDate,
    eventTime: wasFinish && desired !== POINT_TYPES.finish ? '' : route.eventTime,
  }
}

/**
 * Keeps the linear main chain valid: exactly one start at the beginning and one finish at the end.
 * A single remaining point keeps its current role.
 */
export function normalizeMainPointTypes(routes: Route[], preserveStayOnFinish = false): Route[] {
  if (routes.length <= 1) return routes
  return routes.map((route, index) => {
    const desired = index === 0
      ? POINT_TYPES.start
      : index === routes.length - 1
        ? POINT_TYPES.finish
        : POINT_TYPES.normal
    return convertPointType(route, desired, preserveStayOnFinish)
  })
}

export interface DetachedRouteResult {
  routes: Route[]
  detachedRoute: Route
}

/** Removes the target of a main connection from the chain; the rest of the chain closes around it. */
export function detachRouteFromChain(routes: Route[], routeId: string): DetachedRouteResult | null {
  const index = routes.findIndex((route) => route.id === routeId)
  if (index <= 0) return null
  const remaining = routes.filter((route) => route.id !== routeId)
  return {
    routes: normalizeMainPointTypes(remaining, true),
    detachedRoute: routes[index],
  }
}

/** Inserts a loose card at a specific position and restores valid start/finish roles. */
export function insertDetachedRoute(routes: Route[], detachedRoute: Route, insertIndex: number): Route[] {
  const index = Math.max(0, Math.min(insertIndex, routes.length))
  const next = [
    ...routes.slice(0, index),
    detachedRoute,
    ...routes.slice(index),
  ]
  return normalizeMainPointTypes(next)
}
