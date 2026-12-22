import type { CalcDirection, ConflictSuggestions, Route, RouteTimingInsightOrNull, StayFix } from '../types'
import { getRouteTimeConflict } from '../utils/timeUtils'

interface StayCandidate {
  routeId: string
  routeName: string
  stayMinutes: number
}

export function getConflictSuggestions(
  routes: Route[],
  insights: RouteTimingInsightOrNull[],
  direction: CalcDirection = 'forward'
): ConflictSuggestions | null {
  const localConflictIndex = routes.findIndex((_, index) => getRouteTimeConflict(routes, index))
  const conflictIndex = localConflictIndex >= 0
    ? localConflictIndex
    : insights.findIndex((insight) => insight?.hasConflict && insight.slackMinutes < 0)
  if (conflictIndex < 0) return null

  const localConflict = getRouteTimeConflict(routes, conflictIndex)
  const shortfallMinutes = localConflict?.deficitMinutes || Math.abs(insights[conflictIndex]?.slackMinutes ?? 0)
  const candidates: StayCandidate[] = []

  const consider = (route: Route, index: number) => {
    if (route.pointType === 'finish') return
    const stay = Math.max(0, Number(route.stayDuration) || 0)
    if (stay > 0) {
      candidates.push({
        routeId: route.id,
        routeName: route.destination?.name || `Точка ${index + 1}`,
        stayMinutes: stay,
      })
    }
  }

  routes.forEach((route, index) => {
    if (insights[index]?.hasConflict) consider(route, index)
  })
  if (candidates.length === 0) {
    routes.forEach((route, index) => {
      if (index <= conflictIndex && (!localConflict || route.pointType !== 'start')) consider(route, index)
    })
  }

  const stay = candidates.reduce<StayCandidate | null>(
    (best, candidate) => (!best || candidate.stayMinutes > best.stayMinutes ? candidate : best),
    null
  )
  const stayFix: StayFix | null = stay
    ? {
        ...stay,
        reductionMinutes: Math.min(stay.stayMinutes, shortfallMinutes),
        newStayMinutes: Math.max(0, stay.stayMinutes - shortfallMinutes),
        fullyResolves: stay.stayMinutes >= shortfallMinutes,
      }
    : null

  return {
    conflictRouteName: stay?.routeName || routes[conflictIndex]?.destination?.name || `Точка ${conflictIndex + 1}`,
    conflictRouteId: routes[conflictIndex]?.id || null,
    shortfallMinutes,
    stayFix,
    anchorShiftMinutes: direction === 'backward' ? shortfallMinutes : -shortfallMinutes,
  }
}
