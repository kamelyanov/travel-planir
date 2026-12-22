import { POINT_TYPES } from '../constants/themes'
import type { FeasibilityResult, FixedField, Route, Trip } from '../types'
import { formatDuration, getRouteTimeConflict } from '../utils/timeUtils'

export interface FeasibilityConflictInfo {
  message: string
  field?: FixedField
}

/** Human-readable explanation of the feasibility conflict for the offending checkpoint card. */
export function getFeasibilityConflict(
  routes: Route[],
  feasibility: FeasibilityResult,
  index: number
): FeasibilityConflictInfo | null {
  if (!feasibility.hasConflict || feasibility.conflictingRouteIndex !== index) return null
  const startTime = routes[0]?.dates.startTime || '--:--'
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
    return {
      message: `${fieldLabel} закреплено на ${shortfall} раньше, чем позволяет маршрут. Опоздание — ${shortfall}.`,
      field: conflict?.field,
    }
  }
  if (feasibility.reason === 'travel-order') {
    return { message: `Прибытие на ${shortfall} раньше отправления из предыдущей точки.`, field: 'arrival' }
  }
  return { message: `Не хватает ${shortfall} до жёсткого дедлайна.` }
}

export function isChecklistRelevant(trip: Trip): boolean {
  if ((trip.checklist || []).length > 0) return true
  const startRoute = trip.routes.find((route) => route.pointType === POINT_TYPES.start) || trip.routes[0]
  const startDate = startRoute?.dates?.startDate
  if (!startDate) return false
  const twoDaysFromNow = Date.now() + 48 * 60 * 60 * 1000
  const start = new Date(`${startDate}T${startRoute.dates?.startTime || '23:59'}`).getTime()
  return start <= twoDaysFromNow
}
