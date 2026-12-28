import type { CalcDirection, Route, RouteTimingInsightOrNull } from '../types'
import { getRouteTimeConflict, getRouteTimingInsights, recalculateRoutes } from '../utils/timeUtils'

export type DistributorMode = 'deficit' | 'surplus'

export interface DistributorRow {
  routeId: string
  routeName: string
  currentMinutes: number
  /** Minutes this point can give (deficit) or accept (surplus). */
  availableMinutes: number
  locked: boolean
  kind: 'stay'
}

export interface DistributorPlan {
  mode: DistributorMode
  /** Deficit: minutes to collect. Surplus: minutes available to spend. */
  targetMinutes: number
  rows: DistributorRow[]
  /** Surplus only: the whole amount can be spent by leaving later (shiftTrip). */
  canShiftLater: boolean
}

const MIN_STAY_MINUTES = 20

export interface BuildTimeDistributorOptions {
  excludeRouteIds?: string[]
  direction?: CalcDirection
}

function isStayEditable(route: Route): boolean {
  return route.pointType === 'normal' && !route.isLocked && !route.isOvernight
}

/** Largest deadline or local timing shortfall currently unresolved by the route. */
export function getScheduleDeficitMinutes(routes: Route[]): number {
  let deficit = 0
  const insights = getRouteTimingInsights(routes)
  insights.forEach((insight) => {
    if (insight?.hasConflict && insight.slackMinutes < 0) {
      deficit = Math.max(deficit, -insight.slackMinutes)
    }
  })
  routes.forEach((_, index) => {
    const conflict = getRouteTimeConflict(routes, index)
    if (conflict) deficit = Math.max(deficit, conflict.deficitMinutes)
  })
  return deficit
}

export function buildTimeDistributor(
  routes: Route[],
  mode: DistributorMode,
  targetMinutes: number,
  options: BuildTimeDistributorOptions = {}
): DistributorPlan | null {
  const insights: RouteTimingInsightOrNull[] = getRouteTimingInsights(routes)
  const target = Math.max(0, Math.round(targetMinutes))
  if (target === 0) return null
  const excluded = new Set(options.excludeRouteIds || [])

  if (mode === 'deficit') {
    const baselineDeficit = options.direction ? getScheduleDeficitMinutes(routes) : 0
    const rows: DistributorRow[] = routes
      .map((route, index) => {
        const stay = Math.max(0, Number(route.stayDuration) || 0)
        if (excluded.has(route.id) || !isStayEditable(route) || stay <= 0) return null
        const maxStay = insights[index]?.maxStayMinutes ?? stay
        let available = Math.max(0, Math.min(stay, maxStay) - MIN_STAY_MINUTES)
        if (available <= 0) return null
        if (options.direction) {
          // A pinned departure can isolate earlier stops from the finish deadline.
          // Only count minutes that the real recalculation turns into deficit relief.
          const reducedStay = stay - available
          const simulated = routes.map((item) => item.id === route.id
            ? { ...item, stayDuration: reducedStay }
            : item)
          const afterDeficit = getScheduleDeficitMinutes(recalculateRoutes(simulated, options.direction))
          available = Math.min(available, Math.max(0, baselineDeficit - afterDeficit))
          if (available <= 0) return null
        }
        return {
          routeId: route.id,
          routeName: route.destination?.name || `Точка ${index + 1}`,
          currentMinutes: stay,
          availableMinutes: available,
          locked: false,
          kind: 'stay' as const,
        }
      })
      .filter((row): row is DistributorRow => Boolean(row))
      .sort((a, b) => b.availableMinutes - a.availableMinutes)
    if (rows.length === 0) return null
    return { mode, targetMinutes: target, rows, canShiftLater: false }
  }

  const rows: DistributorRow[] = routes
    .map((route, index) => {
      if (!isStayEditable(route)) return null
      const stay = Math.max(0, Number(route.stayDuration) || 0)
      const addCap = Math.max(0, Math.round(stay * 0.5))
      const slackCap = Math.max(0, insights[index]?.slackMinutes ?? 0)
      const available = Math.min(addCap, slackCap > 0 ? slackCap : addCap)
      if (available <= 0) return null
      return {
        routeId: route.id,
        routeName: route.destination?.name || `Точка ${index + 1}`,
        currentMinutes: stay,
        availableMinutes: available,
        locked: false,
        kind: 'stay' as const,
      }
    })
    .filter((row): row is DistributorRow => Boolean(row))
    .sort((a, b) => b.availableMinutes - a.availableMinutes)
  return { mode, targetMinutes: target, rows, canShiftLater: rows.length >= 0 }
}

/** Even split of `amount` across rows respecting per-row caps. Pure: clones caps internally. */
export function splitEvenly(rows: DistributorRow[], amount: number): Record<string, number> {
  const caps = new Map(rows.map((row) => [row.routeId, row.availableMinutes]))
  const allocations: Record<string, number> = {}
  let remaining = amount
  let candidates = rows.filter((row) => (caps.get(row.routeId) || 0) > 0)
  while (remaining > 0 && candidates.length > 0) {
    const share = Math.ceil(remaining / candidates.length)
    const next: DistributorRow[] = []
    for (const row of candidates) {
      if (remaining <= 0) break
      const cap = caps.get(row.routeId) || 0
      const give = Math.min(share, cap, remaining)
      allocations[row.routeId] = (allocations[row.routeId] || 0) + give
      remaining -= give
      caps.set(row.routeId, cap - give)
      if (cap - give > 0) next.push(row)
    }
    candidates = next
  }
  return allocations
}

/** Preview new stay per route id after applying allocations. */
export function previewStays(
  plan: DistributorPlan,
  allocations: Record<string, number>
): Array<{ routeId: string; routeName: string; from: number; to: number }> {
  return plan.rows
    .map((row) => {
      const minutes = Math.min(allocations[row.routeId] || 0, row.availableMinutes)
      if (minutes <= 0) return null
      const to = plan.mode === 'deficit'
        ? Math.max(MIN_STAY_MINUTES, row.currentMinutes - minutes)
        : row.currentMinutes + minutes
      return { routeId: row.routeId, routeName: row.routeName, from: row.currentMinutes, to }
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
}
