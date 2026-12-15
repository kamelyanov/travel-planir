import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getTripSummary } from '../utils/timeUtils'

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
    const trip = store.createTripFromTemplate('airport-departure', { isDemo: true })
    expect(useTripStore.getState().activeTripId).toBe(trip.id)
    expect(getTripSummary(useTripStore.getState().getActiveTrip()).leaveTime).toBe('09:25')

    useTripStore.getState().shiftTrip(trip.id, 35)
    const shiftedSummary = getTripSummary(useTripStore.getState().getActiveTrip())
    expect(shiftedSummary.eventTime).toBe('12:35')
    expect(shiftedSummary.leaveTime).toBe('10:05')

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

  it('pins a single time field and restores deleted routes and trips via undo', () => {
    const trip = useTripStore.getState().createTripFromTemplate('airport-departure', { isDemo: true })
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
