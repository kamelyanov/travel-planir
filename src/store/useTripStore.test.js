import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getRouteTimeConflict, getTimeConflicts, getTripSummary, recalculateRoutes } from '../utils/timeUtils'
import { resolveAlternatives } from '../lib/alternatives'
import { createDefaultRoute, createDefaultTrip } from '../lib/tripFactory'
import { buildTimeDistributor, getScheduleDeficitMinutes, previewStays, splitEvenly } from '../lib/timeDistributor'

function createLocalStorageMock() {
  const store = new Map()
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  }
}

vi.stubGlobal('localStorage', createLocalStorageMock())
vi.stubGlobal('crypto', { randomUUID: () => '00000000-0000-4000-8000-000000000000' })

const { useTripStore } = await import('./useTripStore')

describe('useTripStore trip management actions', () => {
  beforeEach(() => {
    useTripStore.getState().clearAll()
    localStorage.clear()
  })

  it('creates a trip from template, shifts schedule, duplicates and updates currency', () => {
    const store = useTripStore.getState()
    const trip = store.createTripFromTemplate('arrive-by', { isDemo: true })
    expect(useTripStore.getState().activeTripId).toBe(trip.id)
    expect(getTripSummary(useTripStore.getState().getActiveTrip()).leaveTime).toBe('11:05')

    useTripStore.getState().shiftTrip(trip.id, 35)
    const shiftedSummary = getTripSummary(useTripStore.getState().getActiveTrip())
    expect(shiftedSummary.eventTime).toBe('12:35')
    expect(shiftedSummary.leaveTime).toBe('11:25')

    useTripStore.getState().updateTripCurrency(trip.id, '$')
    useTripStore.getState().updateRoute(trip.id, shiftedSummary && useTripStore.getState().getActiveTrip().routes[0].id, { cost: 500 })
    expect(getTripSummary(useTripStore.getState().getActiveTrip()).totalCost).toBe(500)

    const copy = useTripStore.getState().duplicateTrip(trip.id)
    expect(useTripStore.getState().trips).toHaveLength(2)
    expect(useTripStore.getState().activeTripId).toBe(copy.id)
    expect(copy.currency).toBe('$')
    expect(JSON.parse(localStorage.getItem('travel_trips_v2'))).toHaveLength(2)
    expect(useTripStore.getState().lastSavedAt).toBeTypeOf('number')
  })

  it('prepends a route and makes it the only start point', () => {
    const trip = useTripStore.getState().createTripFromTemplate('arrive-by')
    const previousStart = trip.routes[0]
    const newRoute = useTripStore.getState().addRoute(trip.id, { destination: { name: 'Новый старт' } }, previousStart.id, 'before')

    useTripStore.getState().setPointType(trip.id, newRoute.id, 'start')
    const routes = useTripStore.getState().getActiveTrip().routes

    expect(routes[0].id).toBe(newRoute.id)
    expect(routes[0].pointType).toBe('start')
    expect(routes[1].id).toBe(previousStart.id)
    expect(routes[1].pointType).toBe('normal')
    expect(routes.filter((route) => route.pointType === 'start')).toHaveLength(1)
  })

  it('appends a route and makes it the only finish point', () => {
    const trip = useTripStore.getState().createTripFromTemplate('arrive-by')
    const previousFinish = trip.routes[trip.routes.length - 1]
    const newRoute = useTripStore.getState().addRoute(trip.id, { destination: { name: 'Новый финиш' } })

    useTripStore.getState().setPointType(trip.id, newRoute.id, 'finish')
    const routes = useTripStore.getState().getActiveTrip().routes

    expect(routes[routes.length - 1].id).toBe(newRoute.id)
    expect(routes[routes.length - 1].pointType).toBe('finish')
    expect(routes[routes.length - 2].id).toBe(previousFinish.id)
    expect(routes[routes.length - 2].pointType).toBe('normal')
    expect(routes[routes.length - 2].fixedField).not.toContain('arrival')
    expect(getRouteTimeConflict(routes, routes.length - 2)).toBeNull()
    expect(routes.filter((route) => route.pointType === 'finish')).toHaveLength(1)
  })

  it('pins a single time field and restores deleted routes and trips via undo', () => {
    const trip = useTripStore.getState().createTripFromTemplate('arrive-by', { isDemo: true })
    const station = trip.routes[1]

    useTripStore.getState().pinRouteField(trip.id, station.id, 'arrival')
    const pinned = useTripStore.getState().getActiveTrip().routes[1]
    expect(pinned.isLocked).toBe(true)
    expect(pinned.fixedField).toEqual(['arrival'])

    useTripStore.getState().deleteRoute(trip.id, station.id)
    expect(useTripStore.getState().getActiveTrip().routes).toHaveLength(2)
    expect(useTripStore.getState().undoLastDelete).toBeTypeOf('function')
    useTripStore.getState().undoLastDelete()
    expect(useTripStore.getState().getActiveTrip().routes).toHaveLength(3)
    expect(useTripStore.getState().lastDeletedSnapshot).toBeNull()

    useTripStore.getState().deleteTrip(trip.id)
    expect(useTripStore.getState().getActiveTrip()).toBeNull()
    useTripStore.getState().undoLastDelete()
    expect(useTripStore.getState().activeTripId).toBe(trip.id)
    expect(useTripStore.getState().getActiveTrip().routes).toHaveLength(3)
  })

  it('stores snapped canvas layout and reorders routes via connectRoutes', () => {
    const trip = useTripStore.getState().createTripFromTemplate('arrive-by', { isDemo: true })
    const [start, station, finish] = trip.routes

    useTripStore.getState().updateTripLayout(trip.id, station.id, { x: 119.6, y: 48.2 })
    expect(useTripStore.getState().getActiveTrip().layout[station.id]).toEqual({ x: 120, y: 48 })

    useTripStore.getState().connectRoutes(trip.id, start.id, finish.id)
    const reordered = useTripStore.getState().getActiveTrip().routes
    expect(reordered.map((route) => route.id)).toEqual([start.id, finish.id, station.id])

    useTripStore.getState().connectRoutes(trip.id, start.id, start.id)
    expect(useTripStore.getState().getActiveTrip().routes.map((route) => route.id))
      .toEqual([start.id, finish.id, station.id])
  })

  it('detaches a linked point outside the route, recalculates the chain and restores it via undo', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [start, station, finish] = trip.routes
    useTripStore.getState().updateTripLayout(trip.id, start.id, { x: 96, y: 300 })
    useTripStore.getState().updateTripLayout(trip.id, station.id, { x: 520, y: 300 })
    useTripStore.getState().updateTripLayout(trip.id, finish.id, { x: 944, y: 300 })
    const alternative = useTripStore.getState().addAlternative(trip.id, station.id, finish.id)
    const before = getTripSummary(useTripStore.getState().getActiveTrip())

    const detached = useTripStore.getState().detachRoute(trip.id, station.id)
    let current = useTripStore.getState().getActiveTrip()

    expect(detached.id).toBe(station.id)
    expect(current.routes.map((route) => route.id)).toEqual([start.id, finish.id])
    expect(current.routes.map((route) => route.pointType)).toEqual(['start', 'finish'])
    expect(current.detachedRoutes.map((route) => route.id)).toEqual([station.id])
    expect(current.alternatives).toHaveLength(0)
    expect(current.layout[station.id].y).toBeGreaterThan(current.layout[finish.id].y)
    expect(getTripSummary(current).totalMinutes).toBeLessThan(before.totalMinutes)
    expect(getTripSummary(current).stops.some((stop) => stop.id === station.id)).toBe(false)
    expect(useTripStore.getState().detachRoute(trip.id, start.id)).toBeNull()

    useTripStore.getState().undoLastDelete()
    current = useTripStore.getState().getActiveTrip()
    expect(current.routes.map((route) => route.id)).toEqual([start.id, station.id, finish.id])
    expect(current.detachedRoutes).toEqual([])
    expect(current.alternatives).toHaveLength(1)
    expect(current.alternatives[0].id).toBe(alternative.id)
    expect(current.layout[station.id]).toEqual({ x: 520, y: 300 })
  })

  it('reinserts a detached card before or after a main route point with recalculation', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [start, station, finish] = trip.routes
    const store = useTripStore.getState

    store().detachRoute(trip.id, station.id)
    store().connectRoutes(trip.id, start.id, station.id)
    let current = store().getActiveTrip()
    expect(current.routes.map((route) => route.id)).toEqual([start.id, station.id, finish.id])
    expect(current.routes.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
    expect(current.detachedRoutes).toEqual([])
    expect(current.routes[1].dates.startTime).not.toBe('')

    store().detachRoute(trip.id, station.id)
    store().connectRoutes(trip.id, station.id, finish.id)
    current = store().getActiveTrip()
    expect(current.routes.map((route) => route.id)).toEqual([start.id, station.id, finish.id])
    expect(current.detachedRoutes).toEqual([])

    store().detachRoute(trip.id, station.id)
    store().connectRoutes(trip.id, finish.id, station.id)
    current = store().getActiveTrip()
    expect(current.routes.map((route) => route.id)).toEqual([start.id, finish.id, station.id])
    expect(current.routes.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
    expect(current.detachedRoutes).toEqual([])

    store().detachRoute(trip.id, station.id)
    store().deleteRoute(trip.id, station.id)
    expect(store().getActiveTrip().detachedRoutes).toEqual([])
    store().undoLastDelete()
    expect(store().getActiveTrip().detachedRoutes.map((route) => route.id)).toEqual([station.id])
  })

  it('preserves total travel time when inserting a point between existing cards', () => {
    const date = '2026-12-28'
    const start = createDefaultRoute({
      id: 'start',
      destination: { name: 'start' },
      pointType: 'start',
      stayDuration: 0,
      travelDuration: 90,
      dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
    })
    const finish = createDefaultRoute({
      id: 'finish',
      destination: { name: 'finish' },
      pointType: 'finish',
      stayDuration: 0,
      travelDuration: 0,
      dates: { startDate: date, endDate: date, startTime: '11:30', endTime: '11:30' },
    })
    const trip = createDefaultTrip({
      id: 'split-duration-trip',
      calcDirection: 'forward',
      routes: recalculateRoutes([start, finish], 'forward'),
    })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })

    const created = useTripStore.getState().addRoute(
      trip.id,
      { destination: { name: 'middle' }, stayDuration: 0 },
      finish.id,
      'before'
    )
    const updated = useTripStore.getState().getActiveTrip()
    const [updatedStart, middle, updatedFinish] = updated.routes

    expect(updated.routes.map((route) => route.id)).toEqual([start.id, created.id, finish.id])
    expect(updatedStart.travelDuration).toBe(45)
    expect(middle.travelDuration).toBe(45)
    expect(updatedStart.travelDuration + middle.travelDuration).toBe(90)
    expect(updatedFinish.id).toBe(finish.id)
    expect(getTripSummary(updated).travelMinutes).toBe(90)
    expect(updatedFinish.dates.startTime).toBe('11:30')
  })

  it('splits the edge travel time when a card is dropped between two cards', () => {
    const date = '2026-12-28'
    const start = createDefaultRoute({
      id: 'start',
      destination: { name: 'start' },
      pointType: 'start',
      stayDuration: 0,
      travelDuration: 95,
      dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
    })
    const finish = createDefaultRoute({
      id: 'finish',
      destination: { name: 'finish' },
      pointType: 'finish',
      stayDuration: 0,
      travelDuration: 0,
      dates: { startDate: date, endDate: date, startTime: '11:35', endTime: '11:35' },
    })
    const trip = createDefaultTrip({
      id: 'split-edge-trip',
      calcDirection: 'backward',
      routes: recalculateRoutes([start, finish], 'backward'),
    })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })

    const created = useTripStore.getState().addRoute(trip.id, {
      destination: { name: 'middle' },
      stayDuration: 0,
    })
    useTripStore.getState().insertRouteOnEdge(trip.id, created.id, start.id, finish.id, { x: 480, y: 240 })
    const updated = useTripStore.getState().getActiveTrip()
    const [updatedStart, middle] = updated.routes

    expect(updated.calcDirection).toBe('backward')
    expect(updated.routes.map((route) => route.id)).toEqual([start.id, created.id, finish.id])
    expect(updatedStart.travelDuration).toBe(47)
    expect(middle.travelDuration).toBe(48)
    expect(updatedStart.travelDuration + middle.travelDuration).toBe(95)
    expect(getTripSummary(updated).travelMinutes).toBe(95)
  })

  it('does not split the edge travel time again when reinserting a card into the same place', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [start, station, finish] = trip.routes
    const originalStartTravel = start.travelDuration
    const originalStationTravel = station.travelDuration

    useTripStore.getState().insertRouteOnEdge(trip.id, station.id, start.id, finish.id, { x: 96, y: 300 })
    const updated = useTripStore.getState().getActiveTrip()

    expect(updated.routes.map((route) => route.id)).toEqual([start.id, station.id, finish.id])
    expect(updated.routes[0].travelDuration).toBe(originalStartTravel)
    expect(updated.routes[1].travelDuration).toBe(originalStationTravel)
  })

  it('inserts main and detached cards onto an edge and recalculates the schedule', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [start, station, finish] = trip.routes
    const store = useTripStore.getState
    const initialFinishTime = finish.dates.startTime

    store().insertRouteOnEdge(trip.id, finish.id, start.id, station.id, { x: 480, y: 240 })
    let current = store().getActiveTrip()
    expect(current.routes.map((route) => route.id)).toEqual([start.id, finish.id, station.id])
    expect(current.routes.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
    expect(current.layout[finish.id]).toEqual({ x: 480, y: 240 })
    expect(current.routes[2].dates.startTime).not.toBe(initialFinishTime)

    store().detachRoute(trip.id, finish.id)
    expect(store().getActiveTrip().detachedRoutes.map((route) => route.id)).toEqual([finish.id])
    store().insertRouteOnEdge(trip.id, finish.id, start.id, station.id, { x: 504, y: 264 })
    current = store().getActiveTrip()
    expect(current.routes.map((route) => route.id)).toEqual([start.id, finish.id, station.id])
    expect(current.detachedRoutes).toEqual([])
    expect(current.layout[finish.id]).toEqual({ x: 504, y: 264 })
    expect(current.routes[1].dates.startTime).not.toBe('')

    const beforeNoop = current.routes.map((route) => route.id)
    store().insertRouteOnEdge(trip.id, finish.id, start.id, finish.id, { x: 0, y: 0 })
    expect(store().getActiveTrip().routes.map((route) => route.id)).toEqual(beforeNoop)
  })

  it('creates an alternative, recalculates it and reports timing/cost deltas', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [, station, finish] = trip.routes
    const created = useTripStore.getState().addAlternative(trip.id, station.id, finish.id)
    expect(created).not.toBeNull()
    expect(created.routes[0].dates.startTime).toBe('10:05')

    const initial = resolveAlternatives(useTripStore.getState().getActiveTrip())[0]
    expect(initial.comparison.arrivalDeltaMinutes).toBe(60)

    useTripStore.getState().updateAlternativeEntryLeg(trip.id, created.id, {
      travelDuration: 10,
      headwayMinutes: 0,
      cost: 20,
    })
    useTripStore.getState().updateAlternativeRoute(trip.id, created.id, created.routes[0].id, {
      travelDuration: 10,
      stayDuration: 5,
      headwayMinutes: 0,
    })
    const faster = resolveAlternatives(useTripStore.getState().getActiveTrip())[0]
    expect(faster.routes[0].dates.startTime).toBe('09:20')
    expect(faster.routes[0].dates.endTime).toBe('09:25')
    expect(faster.comparison.arrivalDeltaMinutes).toBe(-30)
    expect(faster.comparison.costDelta).toBe(20)
    expect(faster.comparison.hasConflict).toBe(false)

    useTripStore.getState().shiftTrip(trip.id, 15)
    const shifted = resolveAlternatives(useTripStore.getState().getActiveTrip())[0]
    expect(shifted.routes[0].dates.startTime).toBe('09:35')
    expect(shifted.comparison.arrivalDeltaMinutes).toBe(-35)
  })

  it('reorders, reattaches and deletes alternative routes with undo', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [start, station, finish] = trip.routes
    const alternative = useTripStore.getState().addAlternative(trip.id, station.id, finish.id)
    const firstId = alternative.routes[0].id
    useTripStore.getState().addAlternativeRoute(
      trip.id,
      alternative.id,
      { destination: { name: 'Второй объезд', address: '' } },
      firstId,
      'after'
    )
    let current = useTripStore.getState().getActiveTrip().alternatives[0]
    expect(current.routes).toHaveLength(2)
    const secondId = current.routes[1].id

    useTripStore.getState().reorderAlternative(trip.id, alternative.id, secondId, firstId)
    current = useTripStore.getState().getActiveTrip().alternatives[0]
    expect(current.routes.map((route) => route.id)).toEqual([secondId, firstId])

    useTripStore.getState().placeAlternativeRoute(trip.id, alternative.id, secondId, 'end')
    current = useTripStore.getState().getActiveTrip().alternatives[0]
    expect(current.routes.map((route) => route.id)).toEqual([firstId, secondId])

    useTripStore.getState().setAlternativeJoin(trip.id, alternative.id, station.id)
    expect(useTripStore.getState().getActiveTrip().alternatives[0].joinRouteId).toBe(finish.id)

    useTripStore.getState().setAlternativeFork(trip.id, alternative.id, start.id)
    expect(useTripStore.getState().getActiveTrip().alternatives[0].forkRouteId).toBe(start.id)

    useTripStore.getState().updateAlternativeLayout(trip.id, alternative.id, firstId, { x: 250.4, y: 601.6 })
    expect(useTripStore.getState().getActiveTrip().alternatives[0].layout[firstId]).toEqual({ x: 250, y: 602 })

    useTripStore.getState().deleteAlternativeRoute(trip.id, alternative.id, secondId)
    current = useTripStore.getState().getActiveTrip().alternatives[0]
    expect(current.routes.map((route) => route.id)).toEqual([firstId])

    useTripStore.getState().deleteAlternative(trip.id, alternative.id)
    expect(useTripStore.getState().getActiveTrip().alternatives).toHaveLength(0)

    useTripStore.getState().undoLastDelete()
    current = useTripStore.getState().getActiveTrip().alternatives[0]
    expect(current.routes.map((route) => route.id)).toEqual([firstId])
  })

  it('restores linked alternatives when undoing deletion of a main route', () => {
    const trip = useTripStore.getState().createTripFromTemplate('depart-at')
    const [, station, finish] = trip.routes
    const alternative = useTripStore.getState().addAlternative(trip.id, station.id, finish.id)

    useTripStore.getState().deleteRoute(trip.id, station.id)
    let currentTrip = useTripStore.getState().getActiveTrip()
    expect(currentTrip.routes).toHaveLength(2)
    expect(currentTrip.alternatives).toHaveLength(0)

    useTripStore.getState().undoLastDelete()
    currentTrip = useTripStore.getState().getActiveTrip()
    expect(currentTrip.routes).toHaveLength(3)
    expect(currentTrip.alternatives).toHaveLength(1)
    expect(currentTrip.alternatives[0].id).toBe(alternative.id)
    expect(currentTrip.alternatives[0].forkRouteId).toBe(station.id)
    expect(currentTrip.alternatives[0].routes).toHaveLength(1)
  })

  it('recalculates preceding routes when finish event time is entered in a forward trip', () => {
    const date = '2026-12-28'
    const makeRoute = (id, stayDuration, extra = {}) => createDefaultRoute({
      id,
      destination: { name: id },
      stayDuration,
      travelDuration: 20,
      dates: { startDate: date, endDate: date, startTime: '', endTime: '' },
      ...extra,
    })
    const routes = recalculateRoutes([
      makeRoute('start', 10, {
        pointType: 'start',
        dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
      }),
      makeRoute('a', 60),
      makeRoute('finish', 0, { pointType: 'finish', travelDuration: 0, acceptedLatenessMinutes: 15 }),
    ], 'forward')
    const trip = createDefaultTrip({ id: 'finish-time-trip', calcDirection: 'forward', routes })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })

    const initialSummary = getTripSummary({ routes })
    expect(initialSummary.endTime).toBe('11:40')

    const result = useTripStore.getState().changeRouteTime(trip.id, 'finish', 'eventTime', '12:00')
    const updatedTrip = useTripStore.getState().getActiveTrip()
    const byId = Object.fromEntries(updatedTrip.routes.map((route) => [route.id, route]))

    expect(result.switchedTo).toBe('backward')
    expect(updatedTrip.calcDirection).toBe('backward')
    expect(byId.start.dates.endTime).toBe('10:20')
    expect(byId.a.dates.startTime).toBe('10:40')
    expect(byId.a.dates.endTime).toBe('11:40')
    expect(byId.finish.dates.startTime).toBe('12:00')
    expect(byId.finish.eventTime).toBe('12:00')
    expect(byId.finish.acceptedLatenessMinutes).toBe(0)
  })

  it('switches to backward when finish time is entered even if the start departure is pinned', () => {
    const date = '2026-12-28'
    const makeRoute = (id, stayDuration, extra = {}) => createDefaultRoute({
      id,
      destination: { name: id },
      stayDuration,
      travelDuration: 20,
      dates: { startDate: date, endDate: date, startTime: '', endTime: '' },
      ...extra,
    })
    const routes = recalculateRoutes([
      makeRoute('start', 0, {
        pointType: 'start',
        isLocked: true,
        fixedField: ['departure'],
        dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
      }),
      makeRoute('a', 60),
      makeRoute('finish', 0, { pointType: 'finish', travelDuration: 0 }),
    ], 'forward')
    const trip = createDefaultTrip({ id: 'pinned-start-trip', calcDirection: 'forward', routes })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })

    const result = useTripStore.getState().changeRouteTime(trip.id, 'finish', 'eventTime', '12:00')
    const updatedTrip = useTripStore.getState().getActiveTrip()
    const byId = Object.fromEntries(updatedTrip.routes.map((route) => [route.id, route]))

    expect(result.switchedTo).toBe('backward')
    expect(updatedTrip.calcDirection).toBe('backward')
    expect(byId.start.dates.endTime).toBe('10:00')
    expect(byId.a.dates.endTime).toBe('11:40')
    expect(byId.finish.dates.startTime).toBe('12:00')
    expect(getTimeConflicts(updatedTrip.routes)).toEqual([])
  })

  it('applies a conflict resolution plan that shifts the schedule and leaves protected stays untouched', () => {
    const date = '2026-12-28'
    const makeRoute = (id, stayDuration, extra = {}) => createDefaultRoute({
      id,
      destination: { name: id },
      stayDuration,
      travelDuration: 20,
      dates: { startDate: date, endDate: date, startTime: '00:00', endTime: '00:00' },
      ...extra,
    })
    const routes = recalculateRoutes([
      makeRoute('start', 0, {
        pointType: 'start',
        dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
      }),
      makeRoute('a', 60),
      makeRoute('locked', 30, { isLocked: true }),
      makeRoute('source', 60),
      makeRoute('finish', 45, {
        pointType: 'finish',
        travelDuration: 0,
        eventDate: date,
        eventTime: '13:40',
      }),
    ], 'forward')
    const trip = createDefaultTrip({ id: 'conflict-trip', calcDirection: 'forward', routes })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })
    const deficit = getScheduleDeficitMinutes(routes)
    const plan = buildTimeDistributor(routes, 'deficit', deficit, {
      excludeRouteIds: ['source'],
      direction: 'forward',
    })
    expect(plan.rows.map((row) => row.routeId)).toEqual(['a'])

    const preview = previewStays(plan, splitEvenly(plan.rows, deficit))
    useTripStore.getState().updateRouteStays(
      trip.id,
      preview.map((row) => ({ routeId: row.routeId, stayDuration: row.to }))
    )
    const updated = useTripStore.getState().getActiveTrip().routes
    const byId = Object.fromEntries(updated.map((route) => [route.id, route]))
    const summary = getTripSummary({ routes: updated })

    expect(byId.a.stayDuration).toBe(50)
    expect(byId.source.stayDuration).toBe(60)
    expect(byId.locked.stayDuration).toBe(30)
    expect(byId.start.stayDuration).toBe(0)
    expect(byId.finish.stayDuration).toBe(45)
    expect(summary.endTime).toBe('13:40')
    expect(summary.actualArrivalBufferMinutes).toBe(0)
    expect(getScheduleDeficitMinutes(updated)).toBe(0)
    expect(getTimeConflicts(updated)).toEqual([])
  })

  it('keeps the remaining deficit visible after a partial stay reduction', () => {
    const date = '2026-12-28'
    const makeRoute = (id, stayDuration, extra = {}) => createDefaultRoute({
      id,
      destination: { name: id },
      stayDuration,
      travelDuration: 20,
      dates: { startDate: date, endDate: date, startTime: '00:00', endTime: '00:00' },
      ...extra,
    })
    const routes = recalculateRoutes([
      makeRoute('start', 0, {
        pointType: 'start',
        dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
      }),
      makeRoute('a', 35),
      makeRoute('source', 60),
      makeRoute('finish', 45, {
        pointType: 'finish',
        travelDuration: 0,
        eventDate: date,
        eventTime: '12:25',
      }),
    ], 'forward')
    const trip = createDefaultTrip({ id: 'partial-trip', calcDirection: 'forward', routes })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })
    const plan = buildTimeDistributor(routes, 'deficit', getScheduleDeficitMinutes(routes), {
      excludeRouteIds: ['source'],
      direction: 'forward',
    })
    expect(plan.rows[0].availableMinutes).toBe(5)

    const preview = previewStays(plan, splitEvenly(plan.rows, 10))
    useTripStore.getState().updateRouteStays(
      trip.id,
      preview.map((row) => ({ routeId: row.routeId, stayDuration: row.to }))
    )
    const updated = useTripStore.getState().getActiveTrip().routes
    const finish = updated[updated.length - 1]

    expect(updated.find((route) => route.id === 'a').stayDuration).toBe(30)
    expect(updated.find((route) => route.id === 'source').stayDuration).toBe(60)
    expect(finish.dates.startTime).toBe('12:30')
    expect(getScheduleDeficitMinutes(updated)).toBe(5)
    expect(getTripSummary({ routes: updated }).actualArrivalBufferMinutes).toBe(-5)
  })

  it('accepts finish lateness without moving the event time and keeps the negative actual buffer', () => {
    const date = '2026-12-28'
    const makeRoute = (id, stayDuration, extra = {}) => createDefaultRoute({
      id,
      destination: { name: id },
      stayDuration,
      travelDuration: 20,
      dates: { startDate: date, endDate: date, startTime: '00:00', endTime: '00:00' },
      ...extra,
    })
    const routes = recalculateRoutes([
      makeRoute('start', 0, {
        pointType: 'start',
        dates: { startDate: date, endDate: date, startTime: '10:00', endTime: '10:00' },
      }),
      makeRoute('a', 60),
      makeRoute('source', 60),
      makeRoute('finish', 45, {
        pointType: 'finish',
        travelDuration: 0,
        eventDate: date,
        eventTime: '12:50',
      }),
    ], 'forward')
    const trip = createDefaultTrip({ id: 'accept-trip', calcDirection: 'forward', routes })
    useTripStore.setState({ trips: [trip], activeTripId: trip.id })

    useTripStore.getState().acceptFinishLateness(trip.id, 10)
    const updated = useTripStore.getState().getActiveTrip().routes
    const finish = updated[updated.length - 1]

    expect(finish.eventTime).toBe('12:50')
    expect(finish.acceptedLatenessMinutes).toBe(10)
    expect(finish.dates.startTime).toBe('13:00')
    expect(getTripSummary({ routes: updated }).actualArrivalBufferMinutes).toBe(-10)
    expect(getTimeConflicts(updated)).toEqual([])
  })
})
