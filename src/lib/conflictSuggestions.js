export function getConflictSuggestions(routes, insights, direction = 'forward') {
  const conflictIndex = insights.findIndex((insight) => insight?.hasConflict && insight.slackMinutes < 0)
  if (conflictIndex < 0) return null

  const shortfallMinutes = Math.abs(insights[conflictIndex].slackMinutes)
  let bestStay = null

  for (let index = 0; index <= conflictIndex; index++) {
    const route = routes[index]
    if (route.pointType === 'finish') continue
    const stay = Math.max(0, Number(route.stayDuration) || 0)
    if (stay > 0 && (!bestStay || stay > bestStay.stayMinutes)) {
      bestStay = { routeId: route.id, routeName: route.destination?.name || `Точка ${index + 1}`, stayMinutes: stay }
    }
  }

  return {
    conflictRouteName: routes[conflictIndex]?.destination?.name || `Точка ${conflictIndex + 1}`,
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
