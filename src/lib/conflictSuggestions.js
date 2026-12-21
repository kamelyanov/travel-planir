import { getRouteTimeConflict } from '../utils/timeUtils'

export function getConflictSuggestions(routes, insights, direction = 'forward') {
  const localConflictIndex = routes.findIndex((_, index) => getRouteTimeConflict(routes, index))
  const conflictIndex = localConflictIndex >= 0
    ? localConflictIndex
    : insights.findIndex((insight) => insight?.hasConflict && insight.slackMinutes < 0)
  if (conflictIndex < 0) return null

  const localConflict = getRouteTimeConflict(routes, conflictIndex)
  const shortfallMinutes = localConflict?.deficitMinutes || Math.abs(insights[conflictIndex].slackMinutes)
  let bestStay = null

  const consider = (route, index) => {
    if (route.pointType === 'finish') return
    const stay = Math.max(0, Number(route.stayDuration) || 0)
    if (stay > 0 && (!bestStay || stay > bestStay.stayMinutes)) {
      bestStay = { routeId: route.id, routeName: route.destination?.name || `Точка ${index + 1}`, stayMinutes: stay }
    }
  }

  routes.forEach((route, index) => {
    if (insights[index]?.hasConflict) consider(route, index)
  })
  if (!bestStay) {
    routes.forEach((route, index) => {
      if (index <= conflictIndex && (!localConflict || route.pointType !== 'start')) consider(route, index)
    })
  }

  return {
    conflictRouteName: bestStay?.routeName || routes[conflictIndex]?.destination?.name || `Точка ${conflictIndex + 1}`,
    conflictRouteId: routes[conflictIndex]?.id || null,
    shortfallMinutes,
    stayFix: bestStay
      ? {
          ...bestStay,
          reductionMinutes: Math.min(bestStay.stayMinutes, shortfallMinutes),
          newStayMinutes: Math.max(0, bestStay.stayMinutes - shortfallMinutes),
          fullyResolves: bestStay.stayMinutes >= shortfallMinutes,
        }
      : null,
    anchorShiftMinutes: direction === 'backward' ? shortfallMinutes : -shortfallMinutes,
  }
}
