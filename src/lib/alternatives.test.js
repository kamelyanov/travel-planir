import { describe, expect, it } from 'vitest'
import { getAlternativeEdgeId, getEdgeId } from '../types/canvas'
import {
  buildAlternativeChain,
  createEntryLeg,
  getEdgeDescriptor,
  pickSuggestedFork,
  resolveAlternative,
  syncTripAlternatives,
} from './alternatives'
import { cloneTrip, createDefaultRoute, instantiateTemplate } from './tripFactory'

function buildForwardTripWithAlternative() {
  const trip = instantiateTemplate('depart-at')
  const [start, station, finish] = trip.routes
  const altRoute = createDefaultRoute({
    destination: { name: 'Объезд', address: '' },
    stayDuration: 5,
    travelDuration: 10,
    headwayMinutes: 0,
    cost: 0,
  })
  const alternative = {
    id: 'alt-1',
    name: 'Быстрый вариант',
    forkRouteId: station.id,
    joinRouteId: finish.id,
    entryLeg: { ...createEntryLeg(station), travelDuration: 10, headwayMinutes: 0, cost: 20 },
    routes: [altRoute],
  }
  return { trip, start, station, finish, alternative, altRoute }
}

describe('alternative path calculations', () => {
  it('resolves an alternative against the main schedule and reports deltas', () => {
    const { trip, alternative, altRoute } = buildForwardTripWithAlternative()
    const resolved = resolveAlternative(trip, alternative)

    expect(resolved).not.toBeNull()
    expect(resolved.routes[0].id).toBe(altRoute.id)
    expect(resolved.routes[0].dates.startTime).toBe('09:20')
    expect(resolved.routes[0].dates.endTime).toBe('09:25')
    expect(resolved.comparison.arrivalDeltaMinutes).toBe(-30)
    expect(resolved.comparison.costDelta).toBe(20)
    expect(resolved.comparison.hasConflict).toBe(false)
  })

  it('reports earlier departure for a backward alternative that adds a stop', () => {
    const baseTrip = instantiateTemplate('arrive-by')
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const targetDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
    const trip = {
      ...baseTrip,
      routes: baseTrip.routes.map((route) => ({
        ...route,
        dates: {
          ...route.dates,
          startDate: targetDate,
          endDate: targetDate,
        },
        eventDate: route.eventDate ? targetDate : route.eventDate,
      })),
    }
    const [, station, finish] = trip.routes
    const alternative = {
      id: 'alt-backward',
      name: 'С остановкой',
      forkRouteId: station.id,
      joinRouteId: finish.id,
      entryLeg: { ...createEntryLeg(station), waitMinutes: 0 },
      routes: [createDefaultRoute({
        destination: { name: 'Остановка', address: '' },
        stayDuration: 15,
        transportType: 'train',
        travelDuration: 40,
        headwayMinutes: 20,
        scheduleAnchorTime: '05:00',
      })],
    }
    const resolved = resolveAlternative(trip, alternative)

    expect(resolved).not.toBeNull()
    expect(resolved.comparison.arrivalDeltaMinutes).toBe(0)
    expect(resolved.comparison.departureDeltaMinutes).toBe(-60)
    expect(resolved.comparison.leaveTime).toBe('10:05')
    expect(resolved.comparison.hasConflict).toBe(false)
  })

  it('rejects invalid fork/join chains', () => {
    const { trip, alternative, start, altRoute } = buildForwardTripWithAlternative()

    expect(buildAlternativeChain(trip.routes, { ...alternative, joinRouteId: start.id })).toBeNull()
    expect(buildAlternativeChain(trip.routes, { ...alternative, routes: [] })).toBeNull()
    expect(resolveAlternative(trip, { ...alternative, forkRouteId: 'missing' })).toBeNull()
    expect(resolveAlternative(trip, alternative)).not.toBeNull()
    expect(altRoute.id).toBeTruthy()
  })

  it('drops broken alternatives during sync and recalculates valid ones', () => {
    const { trip, station, finish, alternative } = buildForwardTripWithAlternative()
    const synced = syncTripAlternatives({ ...trip, alternatives: [alternative] })
    expect(synced.alternatives).toHaveLength(1)
    expect(synced.alternatives[0].routes[0].dates.startTime).toBe('09:20')
    expect(synced.alternatives[0].entryLeg.waitMinutes).toBe(0)

    const withoutJoin = syncTripAlternatives({
      ...trip,
      routes: trip.routes.filter((route) => route.id !== finish.id),
      alternatives: [alternative],
    })
    expect(withoutJoin.alternatives).toHaveLength(0)

    const withoutFork = syncTripAlternatives({
      ...trip,
      routes: trip.routes.filter((route) => route.id !== station.id),
      alternatives: [alternative],
    })
    expect(withoutFork.alternatives).toHaveLength(0)
  })

  it('identifies main, fork, internal and join edges', () => {
    const { trip, station, finish, alternative, altRoute } = buildForwardTripWithAlternative()
    const secondAltRoute = createDefaultRoute({
      destination: { name: 'Второй объезд', address: '' },
      stayDuration: 5,
      travelDuration: 10,
      headwayMinutes: 0,
    })
    const extendedTrip = {
      ...trip,
      alternatives: [{ ...alternative, routes: [altRoute, secondAltRoute] }],
    }

    expect(getEdgeDescriptor(trip, getEdgeId(trip.routes[0].id, station.id))?.kind).toBe('main')
    expect(getEdgeDescriptor(extendedTrip, getAlternativeEdgeId('alt-1', station.id, altRoute.id))).toMatchObject({
      kind: 'alt-fork',
      alternativeId: 'alt-1',
      targetId: altRoute.id,
    })
    expect(getEdgeDescriptor(extendedTrip, getAlternativeEdgeId('alt-1', altRoute.id, secondAltRoute.id))).toMatchObject({
      kind: 'alt-internal',
      sourceId: altRoute.id,
      targetId: secondAltRoute.id,
    })
    expect(getEdgeDescriptor(extendedTrip, getAlternativeEdgeId('alt-1', secondAltRoute.id, finish.id))).toMatchObject({
      kind: 'alt-join',
      sourceId: secondAltRoute.id,
      targetId: finish.id,
    })
    expect(getEdgeDescriptor(extendedTrip, 'unknown-edge')).toBeNull()
  })

  it('suggests the longest unlocked leg for a new alternative', () => {
    const makeRoute = (id, travelDuration, isLocked = false) => createDefaultRoute({
      id,
      destination: { name: id, address: '' },
      travelDuration,
      isLocked,
    })
    const routes = [
      makeRoute('a', 10),
      makeRoute('b', 90, true),
      makeRoute('c', 30),
      makeRoute('d', 5),
    ]

    expect(pickSuggestedFork(routes)).toEqual({ forkRouteId: 'c', joinRouteId: 'd' })
    expect(pickSuggestedFork(routes.map((route) => ({ ...route, isLocked: true })))).toEqual({
      forkRouteId: 'b',
      joinRouteId: 'c',
    })
    expect(pickSuggestedFork(routes.slice(0, 1))).toBeNull()
  })

  it('remaps alternative ids and route links when duplicating a trip', () => {
    const { trip, station, finish, alternative, altRoute } = buildForwardTripWithAlternative()
    const copy = cloneTrip({
      ...trip,
      alternatives: [{ ...alternative, layout: { [altRoute.id]: { x: 100, y: 200 } } }],
    })
    const copiedAlternative = copy.alternatives[0]

    expect(copiedAlternative.id).not.toBe(alternative.id)
    expect(copiedAlternative.forkRouteId).toBe(copy.routes[1].id)
    expect(copiedAlternative.forkRouteId).not.toBe(station.id)
    expect(copiedAlternative.joinRouteId).toBe(copy.routes[2].id)
    expect(copiedAlternative.joinRouteId).not.toBe(finish.id)
    expect(copiedAlternative.routes[0].id).not.toBe(altRoute.id)
    expect(copiedAlternative.layout).toBeUndefined()
    expect(resolveAlternative(copy, copiedAlternative)?.comparison.arrivalDeltaMinutes).toBe(-30)
  })
})
