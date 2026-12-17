import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getRouteTimeConflict, getTripSummary } from '../utils/timeUtils'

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
})
