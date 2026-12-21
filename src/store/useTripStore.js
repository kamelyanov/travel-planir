import { create } from 'zustand'
import { nanoid } from 'nanoid'
import { StorageService } from '../lib/storage'
import { DEFAULT_CHECKLIST } from '../data/checklist'
import {
  createDefaultRoute,
  createDefaultTrip,
  cloneTrip,
  createDemoTrip as buildDemoTrip,
  instantiateTemplate,
} from '../lib/tripFactory'
import {
  calculateStayDuration,
  calculateDatesForNewRoute,
  cascadeRecalculate,
  cascadeRecalculateBackward,
  recalculateRoutes,
  shiftTripSchedule,
  getTimeConflicts,
  applyRouteUpdates,
  previewRouteUpdate,
  normalizeTravelDuration,
  normalizeMinutes,
} from '../utils/timeUtils'
import { POINT_TYPES } from '../constants/themes'

const storage = new StorageService()

const initialTrips = storage.loadTrips()
const migratedTrips = initialTrips.length === 0 ? storage.migrateOldData() : null
const tripsData = (migratedTrips || initialTrips).map((trip) => ({
  calcDirection: 'forward',
  ...trip,
  routes: trip.routes.map((route) => ({
    ...route,
    travelDuration: normalizeTravelDuration(route.travelDuration),
  })),
}))

const collapsedRoutesData = storage.loadCollapsedRoutes() || {}

function persistTrips(trips, activeTripId) {
  const saved = storage.saveTrips(trips)
  return { trips, activeTripId, lastSavedAt: saved ? Date.now() : null }
}

function updateActiveTrip(trips, tripId, updater) {
  return trips.map((trip) => (trip.id === tripId ? updater(trip) : trip))
}

function getLockedFields(route) {
  return [
    'arrival',
    ...(route.pointType !== POINT_TYPES.start && route.pointType !== POINT_TYPES.finish ? ['duration'] : []),
    ...(route.pointType !== POINT_TYPES.finish ? ['departure'] : []),
  ]
}

function seedChecklist(trip) {
  if (Array.isArray(trip.checklist)) return trip
  return {
    ...trip,
    checklist: DEFAULT_CHECKLIST.map((label) => ({ id: nanoid(), label, done: false })),
  }
}

export const useTripStore = create((set, get) => ({
  trips: tripsData,
  activeTripId: tripsData.length > 0 ? tripsData[0].id : null,
  collapsedRoutes: collapsedRoutesData,
  lastSavedAt: null,
  lastDeletedSnapshot: null,

  getActiveTrip: () => {
    const { trips, activeTripId } = get()
    return trips.find((t) => t.id === activeTripId) || null
  },

  createTrip: () => {
    const { trips } = get()
    const startRoute = createDefaultRoute({
      pointType: POINT_TYPES.start,
      colorTheme: 'gray',
      stayDuration: 0,
    })
    const newTrip = createDefaultTrip({ routes: [startRoute] })
    const updatedTrips = [...trips, newTrip]

    set({ ...persistTrips(updatedTrips, newTrip.id) })
    return newTrip
  },

  createTripFromTemplate: (templateId, options = {}) => {
    const { trips } = get()
    const newTrip = instantiateTemplate(templateId, options)
    set({ ...persistTrips([...trips, newTrip], newTrip.id) })
    return newTrip
  },

  createDemoTrip: () => {
    const { trips } = get()
    const newTrip = buildDemoTrip()
    set({ ...persistTrips([...trips, newTrip], newTrip.id) })
    return newTrip
  },

  duplicateTrip: (tripId) => {
    const { trips } = get()
    const source = trips.find((t) => t.id === tripId)
    if (!source) return null
    const copy = cloneTrip(source)
    set({ ...persistTrips([...trips, copy], copy.id) })
    return copy
  },

  deleteTrip: (tripId) => {
    const { trips, activeTripId } = get()
    const removedTrip = trips.find((t) => t.id === tripId)
    const updatedTrips = trips.filter((t) => t.id !== tripId)
    const nextActiveId = activeTripId === tripId
      ? (updatedTrips[0]?.id || null)
      : activeTripId

    set({
      ...persistTrips(updatedTrips, nextActiveId),
      lastDeletedSnapshot: removedTrip
        ? { type: 'trip', trip: removedTrip, index: trips.indexOf(removedTrip), activeTripId }
        : null,
    })
  },

  undoLastDelete: () => {
    const { trips, activeTripId, lastDeletedSnapshot } = get()
    if (!lastDeletedSnapshot) return

    let updatedTrips = trips
    let nextActiveId = activeTripId
    if (lastDeletedSnapshot.type === 'route') {
      updatedTrips = updateActiveTrip(trips, lastDeletedSnapshot.tripId, (trip) => ({
        ...trip,
        routes: lastDeletedSnapshot.routes,
      }))
    } else if (lastDeletedSnapshot.type === 'trip') {
      updatedTrips = [...trips]
      updatedTrips.splice(Math.min(lastDeletedSnapshot.index, trips.length), 0, lastDeletedSnapshot.trip)
      nextActiveId = lastDeletedSnapshot.activeTripId
    }

    set({ ...persistTrips(updatedTrips, nextActiveId), lastDeletedSnapshot: null })
  },

  setActiveTrip: (tripId) => {
    set({ activeTripId: tripId })
  },

  updateTripTitle: (tripId, title) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({ ...trip, title }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  updateTripCurrency: (tripId, currency) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({ ...trip, currency }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setTripDirection: (tripId, direction) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      calcDirection: direction,
      routes: recalculateRoutes(trip.routes, direction),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  recalculateTrip: (tripId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      routes: recalculateRoutes(trip.routes, trip.calcDirection || 'forward'),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  shiftTrip: (tripId, offsetMinutes) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      routes: shiftTripSchedule(trip.routes, offsetMinutes, trip.calcDirection || 'forward'),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  addRoute: (tripId, routeData, refRouteId = null, position = 'after') => {
    const { trips, activeTripId } = get()
    const trip = trips.find((t) => t.id === tripId)
    if (!trip) return null

    const refRoute = refRouteId ? trip.routes.find((r) => r.id === refRouteId) : null
    const calculatedDates = refRoute ? calculateDatesForNewRoute(refRoute, position) : null
    const hasCalculatedDates = Boolean(calculatedDates?.startDate && calculatedDates?.startTime)
    const hasExplicitStay = routeData.stayDuration !== undefined
    const newRoute = createDefaultRoute({
      ...routeData,
      pointType: POINT_TYPES.normal,
      travelDuration: normalizeTravelDuration(routeData.travelDuration),
      dates: hasCalculatedDates ? calculatedDates : (routeData.dates || createDefaultRoute().dates),
      stayDuration: hasExplicitStay
        ? normalizeMinutes(routeData.stayDuration, 60)
        : hasCalculatedDates
          ? calculateStayDuration(
              calculatedDates.startDate,
              calculatedDates.startTime,
              calculatedDates.endDate,
              calculatedDates.endTime
            )
          : 60,
    })

    let updatedRoutes
    if (refRoute) {
      const refIndex = trip.routes.findIndex((r) => r.id === refRouteId)
      const insertIndex = position === 'before' ? refIndex : refIndex + 1
      updatedRoutes = [
        ...trip.routes.slice(0, insertIndex),
        newRoute,
        ...trip.routes.slice(insertIndex),
      ]
      updatedRoutes = trip.calcDirection === 'backward'
        ? cascadeRecalculateBackward(updatedRoutes, Math.min(insertIndex + 1, updatedRoutes.length - 1))
        : cascadeRecalculate(updatedRoutes, Math.max(0, insertIndex - 1))
    } else if (trip.routes.length > 0) {
      const lastRoute = trip.routes[trip.routes.length - 1]
      const nextDates = calculateDatesForNewRoute(lastRoute, 'after')
      if (nextDates.startDate) {
        newRoute.dates = nextDates
        if (!hasExplicitStay) {
          newRoute.stayDuration = calculateStayDuration(
            nextDates.startDate,
            nextDates.startTime,
            nextDates.endDate,
            nextDates.endTime
          )
        }
      }
      updatedRoutes = [...trip.routes, newRoute]
    } else {
      updatedRoutes = [newRoute]
    }

    const updatedTrips = updateActiveTrip(trips, tripId, (t) => ({ ...t, routes: updatedRoutes }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
    return newRoute
  },

  updateRoute: (tripId, routeId, updates) => {
    const { trips, activeTripId } = get()
    const normalizedUpdates = {
      ...updates,
      ...(updates.travelDuration !== undefined ? { travelDuration: normalizeTravelDuration(updates.travelDuration) } : {}),
      ...(updates.headwayMinutes !== undefined ? { headwayMinutes: normalizeMinutes(updates.headwayMinutes, 0) } : {}),
      ...(updates.preEventBufferMinutes !== undefined ? { preEventBufferMinutes: normalizeMinutes(updates.preEventBufferMinutes, 0) } : {}),
    }

    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const changedIndex = trip.routes.findIndex((r) => r.id === routeId)
      if (changedIndex < 0) return trip

      const routes = previewRouteUpdate(trip.routes, changedIndex, normalizedUpdates, trip.calcDirection || 'forward')

      return { ...trip, routes }
    })

    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  deleteRoute: (tripId, routeId) => {
    const { trips, activeTripId } = get()
    const targetTrip = trips.find((t) => t.id === tripId)
    const removedRoute = targetTrip?.routes.find((r) => r.id === routeId)
    const updatedTrips = trips
      .map((trip) => {
        if (trip.id !== tripId) return trip
        const routes = trip.routes.filter((r) => r.id !== routeId)
        return routes.length > 0 ? { ...trip, routes: recalculateRoutes(routes, trip.calcDirection) } : null
      })
      .filter(Boolean)

    const nextActiveId = !updatedTrips.some((t) => t.id === tripId)
      ? (updatedTrips[0]?.id || null)
      : activeTripId

    set({
      ...persistTrips(updatedTrips, nextActiveId),
      lastDeletedSnapshot: removedRoute
        ? { type: 'route', tripId, routes: targetTrip.routes, routeName: removedRoute.destination?.name }
        : null,
    })
  },

  toggleRouteLock: (tripId, routeId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      routes: trip.routes.map((route) => {
        if (route.id !== routeId) return route
        const isLocked = !route.isLocked
        return { ...route, isLocked, fixedField: isLocked ? getLockedFields(route) : [] }
      }),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  pinRouteField: (tripId, routeId, field) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      routes: trip.routes.map((route) => route.id === routeId
        ? { ...route, isLocked: true, fixedField: [...new Set([...(route.fixedField || []), field])] }
        : route
      ),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setPointType: (tripId, routeId, pointType) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const routes = trip.routes.map((r) => {
        if (pointType !== POINT_TYPES.normal && r.pointType === pointType) {
          const fixedField = (r.fixedField || []).filter((field) => field !== (pointType === POINT_TYPES.finish ? 'arrival' : 'departure'))
          return {
            ...r,
            pointType: POINT_TYPES.normal,
            colorTheme: r.colorTheme === 'gray' ? 'white' : r.colorTheme,
            fixedField,
            isLocked: r.isLocked && fixedField.length > 0,
          }
        }
        if (r.id !== routeId) return r
        const isEndpoint = pointType !== POINT_TYPES.normal
        const updated = applyRouteUpdates(
          {
            ...r,
            pointType,
            colorTheme: isEndpoint ? 'gray' : 'white',
            stayDuration: pointType === POINT_TYPES.finish ? 0 : r.stayDuration,
          },
          {}
        )
        return updated
      })
      return { ...trip, routes: recalculateRoutes(routes, trip.calcDirection || 'forward') }
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setRouteColorTheme: (tripId, routeId, colorTheme) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      routes: trip.routes.map((route) => (route.id === routeId ? { ...route, colorTheme } : route)),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  checkTimeConflicts: (tripId) => {
    const { trips } = get()
    const trip = trips.find((t) => t.id === tripId)
    if (!trip) return []
    return getTimeConflicts(trip.routes).map((index) => trip.routes[index].id)
  },

  clearAll: () => {
    storage.clearAll()
    set({ trips: [], activeTripId: null, collapsedRoutes: {}, lastSavedAt: null, lastDeletedSnapshot: null })
  },

  toggleCollapseRoute: (routeId) => {
    const { collapsedRoutes } = get()
    const updated = { ...collapsedRoutes }
    if (updated[routeId]) delete updated[routeId]
    else updated[routeId] = true

    set({ collapsedRoutes: updated })
    storage.saveCollapsedRoutes(updated)
  },

  toggleChecklistItem: (tripId, itemId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...seedChecklist(trip),
      checklist: seedChecklist(trip).checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      ),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  addChecklistItem: (tripId, label) => {
    const trimmed = (label || '').trim()
    if (!trimmed) return
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...seedChecklist(trip),
      checklist: [...seedChecklist(trip).checklist, { id: nanoid(), label: trimmed, done: false }],
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  deleteChecklistItem: (tripId, itemId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...seedChecklist(trip),
      checklist: seedChecklist(trip).checklist.filter((item) => item.id !== itemId),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },
}))
