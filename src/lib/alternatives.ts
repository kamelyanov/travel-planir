import type {
  AlternativeLeg,
  CalcDirection,
  Route,
  RouteAlternative,
  RouteUpdates,
  Trip,
} from '../types'
import { getAlternativeEdgeId, getEdgeId } from '../types/canvas'
import {
  getRouteEnd,
  getRouteFeasibility,
  getRouteStart,
  getRouteTimingInsights,
  getTimeConflicts,
  getTripSummary,
  normalizeMinutes,
  normalizeTravelDuration,
  recalculateRoutes,
  signedDiffMinutes,
} from '../utils/timeUtils'

export interface AlternativeComparison {
  arrivalDeltaMinutes: number
  departureDeltaMinutes: number
  durationDeltaMinutes: number
  costDelta: number
  conflictsCount: number
  mainConflictsCount: number
  hasConflict: boolean
  actualArrivalBufferMinutes: number | null
  arrivalTime: string
  arrivalDate: string
  leaveTime: string
  leaveDate: string
}

export interface ResolvedAlternative {
  alternative: RouteAlternative
  routes: Route[]
  entryLeg: AlternativeLeg
  entryRoute: Route
  forkRoute: Route
  joinRoute: Route
  forkIndex: number
  joinIndex: number
  chain: Route[]
  comparison: AlternativeComparison
}

export interface AlternativeChain {
  chain: Route[]
  forkIndex: number
  joinIndex: number
  altStart: number
  altEnd: number
}

export type EdgeDescriptor =
  | { kind: 'main'; id: string; sourceId: string; targetId: string }
  | { kind: 'alt-internal' | 'alt-fork' | 'alt-join'; id: string; alternativeId: string; sourceId: string; targetId: string }

export function createEntryLeg(route: Route): AlternativeLeg {
  return {
    transportType: route.transportType || 'walking',
    travelDuration: normalizeTravelDuration(route.travelDuration),
    headwayMinutes: normalizeMinutes(route.headwayMinutes, 0),
    scheduleAnchorTime: route.scheduleAnchorTime || '00:00',
    waitMinutes: normalizeMinutes(route.waitMinutes, 0),
    cost: normalizeMinutes(route.cost, 0),
    details: route.details || '',
  }
}

export function normalizeAlternativeLeg(leg: Partial<AlternativeLeg> | undefined, fallback?: Route): AlternativeLeg {
  const source = leg || {}
  return {
    transportType: source.transportType || fallback?.transportType || 'walking',
    travelDuration: normalizeTravelDuration(source.travelDuration ?? fallback?.travelDuration),
    headwayMinutes: normalizeMinutes(source.headwayMinutes ?? fallback?.headwayMinutes, 0),
    scheduleAnchorTime: source.scheduleAnchorTime || fallback?.scheduleAnchorTime || '00:00',
    waitMinutes: normalizeMinutes(source.waitMinutes ?? fallback?.waitMinutes, 0),
    cost: normalizeMinutes(source.cost ?? fallback?.cost, 0),
    details: source.details ?? fallback?.details ?? '',
  }
}

export function mergeEntryLeg(leg: AlternativeLeg, updates: RouteUpdates): AlternativeLeg {
  return {
    ...leg,
    ...(updates.transportType !== undefined ? { transportType: updates.transportType } : {}),
    ...(updates.travelDuration !== undefined ? { travelDuration: normalizeTravelDuration(updates.travelDuration) } : {}),
    ...(updates.headwayMinutes !== undefined ? { headwayMinutes: normalizeMinutes(updates.headwayMinutes, 0) } : {}),
    ...(updates.scheduleAnchorTime !== undefined ? { scheduleAnchorTime: updates.scheduleAnchorTime } : {}),
    ...(updates.cost !== undefined ? { cost: normalizeMinutes(updates.cost, 0) } : {}),
    ...(updates.details !== undefined ? { details: updates.details } : {}),
  }
}

/**
 * Builds the full linear chain "main before fork → fork with alt entry leg → alt routes → main from join"
 * so existing cascade recalculation can compute the alternative schedule without mutating the main trip.
 */
export function buildAlternativeChain(routes: Route[], alternative: RouteAlternative): AlternativeChain | null {
  if (!alternative.routes || alternative.routes.length === 0) return null
  const forkIndex = routes.findIndex((route) => route.id === alternative.forkRouteId)
  const joinIndex = routes.findIndex((route) => route.id === alternative.joinRouteId)
  if (forkIndex < 0 || joinIndex < 0 || joinIndex <= forkIndex) return null

  const forkRoute = routes[forkIndex]
  const forkWithEntry: Route = {
    ...forkRoute,
    ...alternative.entryLeg,
    dates: { ...forkRoute.dates },
    fixedField: (forkRoute.fixedField || []).filter((field) => field !== 'travelDuration'),
    waitMinutes: alternative.entryLeg.waitMinutes || 0,
  }

  const altStart = forkIndex + 1
  const altEnd = altStart + alternative.routes.length
  const chain: Route[] = [
    ...routes.slice(0, forkIndex),
    forkWithEntry,
    ...alternative.routes.map((route) => ({ ...route, dates: { ...route.dates }, fixedField: [...(route.fixedField || [])] })),
    ...routes.slice(joinIndex),
  ]
  return { chain, forkIndex, joinIndex, altStart, altEnd }
}

export function resolveAlternative(trip: Trip, alternative: RouteAlternative): ResolvedAlternative | null {
  const built = buildAlternativeChain(trip.routes, alternative)
  if (!built) return null

  const direction: CalcDirection = trip.calcDirection || 'forward'
  const recalculated = recalculateRoutes(built.chain, direction)
  const routes = recalculated.slice(built.altStart, built.altEnd)
  const forkResolved = recalculated[built.forkIndex]
  const entryLeg: AlternativeLeg = { ...alternative.entryLeg, waitMinutes: forkResolved.waitMinutes || 0 }
  const entryRoute: Route = { ...forkResolved, ...entryLeg, waitMinutes: entryLeg.waitMinutes }

  const mainSummary = getTripSummary(trip)
  const altSummary = getTripSummary({ ...trip, routes: recalculated })
  const mainFirst = trip.routes[0]
  const altFirst = recalculated[0]
  const mainLast = trip.routes[trip.routes.length - 1]
  const altLast = recalculated[recalculated.length - 1]
  const conflicts = getTimeConflicts(recalculated)
  const feasibility = getRouteFeasibility(recalculated, { direction })
  const actualArrivalBufferMinutes = altSummary.actualArrivalBufferMinutes
  const hasConflict = feasibility.hasConflict
    || conflicts.length > 0
    || (actualArrivalBufferMinutes !== null && actualArrivalBufferMinutes < 0)

  const comparison: AlternativeComparison = {
    arrivalDeltaMinutes: signedDiffMinutes(getRouteStart(mainLast), getRouteStart(altLast)) ?? 0,
    departureDeltaMinutes: signedDiffMinutes(getRouteEnd(mainFirst), getRouteEnd(altFirst)) ?? 0,
    durationDeltaMinutes: altSummary.totalMinutes !== null && mainSummary.totalMinutes !== null
      ? altSummary.totalMinutes - mainSummary.totalMinutes
      : 0,
    costDelta: altSummary.totalCost - mainSummary.totalCost,
    conflictsCount: conflicts.length,
    mainConflictsCount: getTimeConflicts(trip.routes).length,
    hasConflict,
    actualArrivalBufferMinutes,
    arrivalTime: altSummary.endTime,
    arrivalDate: altSummary.endDate,
    leaveTime: altSummary.leaveTime,
    leaveDate: altSummary.leaveDate,
  }

  return {
    alternative,
    routes,
    entryLeg,
    entryRoute,
    forkRoute: trip.routes[built.forkIndex],
    joinRoute: trip.routes[built.joinIndex],
    forkIndex: built.forkIndex,
    joinIndex: built.joinIndex,
    chain: recalculated,
    comparison,
  }
}

export function resolveAlternatives(trip: Trip): ResolvedAlternative[] {
  return (trip.alternatives || []).flatMap((alternative) => {
    const resolved = resolveAlternative(trip, alternative)
    return resolved ? [resolved] : []
  })
}

/**
 * Recomputes stored alternative schedules after any main/alternative mutation.
 * Alternatives whose fork/join no longer form a valid forward segment are dropped.
 */
export function syncTripAlternatives(trip: Trip): Trip {
  if (!trip.alternatives || trip.alternatives.length === 0) return trip
  const alternatives: RouteAlternative[] = []
  for (const alternative of trip.alternatives) {
    const resolved = resolveAlternative(trip, alternative)
    if (!resolved) continue
    alternatives.push({
      ...alternative,
      routes: resolved.routes,
      entryLeg: resolved.entryLeg,
    })
  }
  return { ...trip, alternatives }
}

export function getEdgeDescriptor(trip: Trip, edgeId: string): EdgeDescriptor | null {
  for (let index = 0; index < trip.routes.length - 1; index++) {
    const sourceId = trip.routes[index].id
    const targetId = trip.routes[index + 1].id
    if (getEdgeId(sourceId, targetId) === edgeId) {
      return { kind: 'main', id: edgeId, sourceId, targetId }
    }
  }

  for (const alternative of trip.alternatives || []) {
    const altRoutes = alternative.routes
    if (altRoutes.length === 0) continue
    const first = altRoutes[0]
    const last = altRoutes[altRoutes.length - 1]
    const forkId = getAlternativeEdgeId(alternative.id, alternative.forkRouteId, first.id)
    if (forkId === edgeId) {
      return {
        kind: 'alt-fork',
        id: edgeId,
        alternativeId: alternative.id,
        sourceId: alternative.forkRouteId,
        targetId: first.id,
      }
    }
    for (let index = 0; index < altRoutes.length - 1; index++) {
      const internalId = getAlternativeEdgeId(alternative.id, altRoutes[index].id, altRoutes[index + 1].id)
      if (internalId === edgeId) {
        return {
          kind: 'alt-internal',
          id: edgeId,
          alternativeId: alternative.id,
          sourceId: altRoutes[index].id,
          targetId: altRoutes[index + 1].id,
        }
      }
    }
    const joinId = getAlternativeEdgeId(alternative.id, last.id, alternative.joinRouteId)
    if (joinId === edgeId) {
      return {
        kind: 'alt-join',
        id: edgeId,
        alternativeId: alternative.id,
        sourceId: last.id,
        targetId: alternative.joinRouteId,
      }
    }
  }
  return null
}

export function getAlternativeConflictRouteIds(resolved: ResolvedAlternative): Set<string> {
  const altIds = new Set(resolved.routes.map((route) => route.id))
  const conflicts = getTimeConflicts(resolved.chain)
  return new Set(
    conflicts
      .map((index) => resolved.chain[index]?.id)
      .filter((id): id is string => Boolean(id && altIds.has(id)))
  )
}

export function getAlternativeInsights(resolved: ResolvedAlternative) {
  return getRouteTimingInsights(resolved.chain)
}

export function pickSuggestedFork(routes: Route[]): { forkRouteId: string; joinRouteId: string } | null {
  if (routes.length < 2) return null
  let bestIndex = -1
  let bestDuration = -1
  let fallbackIndex = 0
  let fallbackDuration = -1
  for (let index = 0; index < routes.length - 1; index++) {
    const duration = normalizeTravelDuration(routes[index].travelDuration, 0)
    if (duration > fallbackDuration) {
      fallbackDuration = duration
      fallbackIndex = index
    }
    if (!routes[index].isLocked && duration > bestDuration) {
      bestDuration = duration
      bestIndex = index
    }
  }
  const chosenIndex = bestIndex >= 0 ? bestIndex : fallbackIndex
  return {
    forkRouteId: routes[chosenIndex].id,
    joinRouteId: routes[chosenIndex + 1].id,
  }
}
