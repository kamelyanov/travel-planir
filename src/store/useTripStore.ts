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
  applyAcceptedLateness,
  getTimeConflicts,
  getTravelDurationMinutes,
  applyRouteUpdates,
  previewRouteUpdate,
  normalizeTravelDuration,
  normalizeMinutes,
  splitTravelDuration,
} from '../utils/timeUtils'
import {
  buildAlternativeChain,
  createEntryLeg,
  mergeEntryLeg,
  syncTripAlternatives,
} from '../lib/alternatives'
import { detachRouteFromChain, insertDetachedRoute, normalizeMainPointTypes } from '../lib/routeLinks'
import { resolveDetachedPositions, resolveRoutePositions } from '../lib/canvasLayout'
import { POINT_TYPES } from '../constants/themes'
import type {
  CalcDirection,
  CanvasPosition,
  ColorTheme,
  DeletedSnapshot,
  FixedField,
  PointType,
  Route,
  RouteAlternative,
  RouteDraft,
  RouteTimeChangeResult,
  RouteTimeField,
  RouteUpdatePosition,
  RouteUpdates,
  Trip,
  TripDraft,
} from '../types'

const storage = new StorageService()

const initialTrips = storage.loadTrips()
const migratedTrips = initialTrips.length === 0 ? storage.migrateOldData() : null
const tripsData: Trip[] = (migratedTrips || initialTrips).map((trip) => ({
  ...trip,
  calcDirection: trip.calcDirection || 'forward',
  routes: trip.routes.map((route) => ({
    ...route,
    travelDuration: normalizeTravelDuration(route.travelDuration),
  })),
}))

const collapsedRoutesData = storage.loadCollapsedRoutes() || {}

interface HistoryEntry {
  trips: Trip[]
  activeTripId: string | null
}

const HISTORY_LIMIT = 50
const historyPast: HistoryEntry[] = []
const historyFuture: HistoryEntry[] = []
let isTimeTravel = false

function persistTrips(trips: Trip[], activeTripId: string | null): Pick<TripStore, 'trips' | 'activeTripId' | 'lastSavedAt'> {
  const saved = storage.saveTrips(trips)
  return { trips, activeTripId, lastSavedAt: saved ? Date.now() : null }
}

function updateActiveTrip(trips: Trip[], tripId: string, updater: (trip: Trip) => Trip): Trip[] {
  return trips.map((trip) => (trip.id === tripId ? updater(trip) : trip))
}

function getLockedFields(route: Route): FixedField[] {
  return [
    'arrival',
    ...(route.pointType !== POINT_TYPES.start && route.pointType !== POINT_TYPES.finish ? (['duration'] as FixedField[]) : []),
    ...(route.pointType !== POINT_TYPES.finish ? (['departure'] as FixedField[]) : []),
  ]
}

function normalizeRouteUpdates(updates: RouteUpdates): RouteUpdates {
  return {
    ...updates,
    ...(updates.travelDuration !== undefined ? { travelDuration: normalizeTravelDuration(updates.travelDuration) } : {}),
    ...(updates.headwayMinutes !== undefined ? { headwayMinutes: normalizeMinutes(updates.headwayMinutes, 0) } : {}),
    ...(updates.preEventBufferMinutes !== undefined ? { preEventBufferMinutes: normalizeMinutes(updates.preEventBufferMinutes, 0) } : {}),
  }
}

function cloneAlternative(alternative: RouteAlternative): RouteAlternative {
  return {
    ...alternative,
    entryLeg: { ...alternative.entryLeg },
    layout: alternative.layout ? { ...alternative.layout } : undefined,
    routes: alternative.routes.map((route) => ({
      ...route,
      destination: { ...route.destination },
      dates: { ...route.dates },
      fixedField: [...(route.fixedField || [])],
    })),
  }
}

function updateAlternativeInTrip(
  trip: Trip,
  alternativeId: string,
  updater: (alternative: RouteAlternative) => RouteAlternative
): Trip {
  if (!trip.alternatives) return trip
  return syncTripAlternatives({
    ...trip,
    alternatives: trip.alternatives.map((alternative) =>
      alternative.id === alternativeId ? updater(alternative) : alternative
    ),
  })
}

function seedChecklist(trip: Trip): Trip & { checklist: NonNullable<Trip['checklist']> } {
  if (Array.isArray(trip.checklist)) return trip as Trip & { checklist: NonNullable<Trip['checklist']> }
  return {
    ...trip,
    checklist: DEFAULT_CHECKLIST.map((label) => ({ id: nanoid(), label, done: false })),
  }
}

export interface TripStore {
  trips: Trip[]
  activeTripId: string | null
  collapsedRoutes: Record<string, boolean>
  lastSavedAt: number | null
  lastDeletedSnapshot: DeletedSnapshot | null

  getActiveTrip: () => Trip | null
  createTrip: () => Trip
  createTripFromTemplate: (templateId: string, options?: { isDemo?: boolean }) => Trip
  createDemoTrip: () => Trip
  duplicateTrip: (tripId: string) => Trip | null
  deleteTrip: (tripId: string) => void
  undoLastDelete: () => void
  setActiveTrip: (tripId: string | null) => void
  updateTripTitle: (tripId: string, title: string) => void
  updateTripCurrency: (tripId: string, currency: string) => void
  updateTripLayout: (tripId: string, routeId: string, position: CanvasPosition) => void
  updateAlternativeLayout: (tripId: string, alternativeId: string, routeId: string, position: CanvasPosition) => void
  addAlternative: (tripId: string, forkRouteId: string, joinRouteId: string) => RouteAlternative | null
  renameAlternative: (tripId: string, alternativeId: string, name: string) => void
  deleteAlternative: (tripId: string, alternativeId: string) => void
  deleteAlternativeRoute: (tripId: string, alternativeId: string, routeId: string) => void
  updateAlternativeRoute: (tripId: string, alternativeId: string, routeId: string, updates: RouteUpdates) => void
  updateAlternativeEntryLeg: (tripId: string, alternativeId: string, updates: RouteUpdates) => void
  addAlternativeRoute: (
    tripId: string,
    alternativeId: string,
    routeData?: RouteDraft,
    refRouteId?: string | null,
    position?: RouteUpdatePosition
  ) => Route | null
  reorderAlternative: (tripId: string, alternativeId: string, sourceId: string, targetId: string) => void
  placeAlternativeRoute: (tripId: string, alternativeId: string, routeId: string, position: 'start' | 'end') => void
  setAlternativeFork: (tripId: string, alternativeId: string, forkRouteId: string) => void
  setAlternativeJoin: (tripId: string, alternativeId: string, joinRouteId: string) => void
  toggleAlternativeRouteLock: (tripId: string, alternativeId: string, routeId: string) => void
  pinAlternativeRouteField: (tripId: string, alternativeId: string, routeId: string, field: FixedField) => void
  setTripDirection: (tripId: string, direction: CalcDirection) => void
  recalculateTrip: (tripId: string) => void
  shiftTrip: (tripId: string, offsetMinutes: number) => void
  acceptFinishLateness: (tripId: string, minutes?: number) => void
  addRoute: (tripId: string, routeData?: RouteDraft, refRouteId?: string | null, position?: RouteUpdatePosition) => Route | null
  changeRouteTime: (
    tripId: string,
    routeId: string,
    field: RouteTimeField,
    value: string
  ) => RouteTimeChangeResult
  updateRoute: (tripId: string, routeId: string, updates: RouteUpdates) => void
  updateRouteStays: (tripId: string, stays: Array<{ routeId: string; stayDuration: number }>) => void
  deleteRoute: (tripId: string, routeId: string) => void
  deleteRoutes: (tripId: string, routeIds: string[]) => void
  duplicateRoute: (tripId: string, routeId: string) => Route | null
  reverseTrip: (tripId: string) => void
  undo: () => void
  redo: () => void
  detachRoute: (tripId: string, routeId: string) => Route | null
  connectRoutes: (tripId: string, sourceId: string, targetId: string) => void
  insertRouteOnEdge: (
    tripId: string,
    routeId: string,
    sourceId: string,
    targetId: string,
    position: CanvasPosition
  ) => void
  toggleRouteLock: (tripId: string, routeId: string) => void
  pinRouteField: (tripId: string, routeId: string, field: FixedField) => void
  setPointType: (tripId: string, routeId: string, pointType: PointType) => void
  setRouteColorTheme: (tripId: string, routeId: string, colorTheme: ColorTheme) => void
  checkTimeConflicts: (tripId: string) => string[]
  clearAll: () => void
  toggleCollapseRoute: (routeId: string) => void
  toggleChecklistItem: (tripId: string, itemId: string) => void
  addChecklistItem: (tripId: string, label: string) => void
  deleteChecklistItem: (tripId: string, itemId: string) => void
}

export const useTripStore = create<TripStore>((set, get) => ({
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
    if (lastDeletedSnapshot.type === 'route' && lastDeletedSnapshot.tripId && lastDeletedSnapshot.routes) {
      const restoredRoutes = lastDeletedSnapshot.routes
      const restoredAlternatives = lastDeletedSnapshot.alternatives
      const restoredDetachedRoutes = lastDeletedSnapshot.detachedRoutes
      updatedTrips = updateActiveTrip(trips, lastDeletedSnapshot.tripId, (trip) => syncTripAlternatives({
        ...trip,
        routes: restoredRoutes,
        detachedRoutes: restoredDetachedRoutes || [],
        layout: lastDeletedSnapshot.layout ? { ...lastDeletedSnapshot.layout } : undefined,
        ...(restoredAlternatives ? { alternatives: restoredAlternatives.map(cloneAlternative) } : {}),
      }))
    } else if (lastDeletedSnapshot.type === 'trip' && lastDeletedSnapshot.trip) {
      updatedTrips = [...trips]
      updatedTrips.splice(Math.min(lastDeletedSnapshot.index ?? 0, trips.length), 0, lastDeletedSnapshot.trip)
      nextActiveId = lastDeletedSnapshot.activeTripId ?? nextActiveId
    } else if (
      lastDeletedSnapshot.type === 'alternative'
      && lastDeletedSnapshot.tripId
      && lastDeletedSnapshot.alternative
    ) {
      const restoredAlternative = lastDeletedSnapshot.alternative
      updatedTrips = updateActiveTrip(trips, lastDeletedSnapshot.tripId, (trip) => {
        const alternatives = [...(trip.alternatives || [])]
        const insertAt = Math.min(lastDeletedSnapshot.alternativeIndex ?? alternatives.length, alternatives.length)
        alternatives.splice(insertAt, 0, restoredAlternative)
        return syncTripAlternatives({ ...trip, alternatives })
      })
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

  updateTripLayout: (tripId, routeId, position) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      layout: { ...(trip.layout || {}), [routeId]: { x: Math.round(position.x), y: Math.round(position.y) } },
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  updateAlternativeLayout: (tripId, alternativeId, routeId, position) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      alternatives: (trip.alternatives || []).map((alternative) =>
        alternative.id === alternativeId
          ? {
              ...alternative,
              layout: {
                ...(alternative.layout || {}),
                [routeId]: { x: Math.round(position.x), y: Math.round(position.y) },
              },
            }
          : alternative
      ),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  addAlternative: (tripId, forkRouteId, joinRouteId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    if (!trip) return null
    const forkIndex = trip.routes.findIndex((route) => route.id === forkRouteId)
    const joinIndex = trip.routes.findIndex((route) => route.id === joinRouteId)
    if (forkIndex < 0 || joinIndex < 0 || joinIndex <= forkIndex) return null

    const entryLeg = createEntryLeg(trip.routes[forkIndex])
    const existingNames = new Set((trip.alternatives || []).map((alternative) => alternative.name))
    let number = (trip.alternatives?.length || 0) + 1
    let name = `Вариант ${number}`
    while (existingNames.has(name)) {
      number += 1
      name = `Вариант ${number}`
    }

    const altRoute = createDefaultRoute({
      destination: { name: `Объезд ${number}` },
      stayDuration: 15,
      colorTheme: 'orange',
      transportType: entryLeg.transportType,
      travelDuration: entryLeg.travelDuration,
      headwayMinutes: entryLeg.headwayMinutes,
      scheduleAnchorTime: entryLeg.scheduleAnchorTime,
      cost: entryLeg.cost,
      details: '',
    })
    const alternative: RouteAlternative = {
      id: nanoid(),
      name,
      forkRouteId,
      joinRouteId,
      entryLeg,
      routes: [altRoute],
    }
    const nextTrip = syncTripAlternatives({
      ...trip,
      alternatives: [...(trip.alternatives || []), alternative],
    })
    const updatedTrips = updateActiveTrip(trips, tripId, () => nextTrip)
    set({ ...persistTrips(updatedTrips, activeTripId) })
    return nextTrip.alternatives?.find((item) => item.id === alternative.id) || alternative
  },

  renameAlternative: (tripId, alternativeId, name) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      alternatives: (trip.alternatives || []).map((alternative) =>
        alternative.id === alternativeId ? { ...alternative, name: trimmed } : alternative
      ),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  deleteAlternative: (tripId, alternativeId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternativeIndex = trip?.alternatives?.findIndex((item) => item.id === alternativeId) ?? -1
    const alternative = trip && alternativeIndex >= 0 ? trip.alternatives?.[alternativeIndex] : undefined
    if (!trip || !alternative) return
    const updatedTrips = updateActiveTrip(trips, tripId, (current) => ({
      ...current,
      alternatives: (current.alternatives || []).filter((item) => item.id !== alternativeId),
    }))
    set({
      ...persistTrips(updatedTrips, activeTripId),
      lastDeletedSnapshot: {
        type: 'alternative',
        tripId,
        alternative: cloneAlternative(alternative),
        alternativeIndex,
      },
    })
  },

  deleteAlternativeRoute: (tripId, alternativeId, routeId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternativeIndex = trip?.alternatives?.findIndex((item) => item.id === alternativeId) ?? -1
    const alternative = trip && alternativeIndex >= 0 ? trip.alternatives?.[alternativeIndex] : undefined
    const removed = alternative?.routes.find((route) => route.id === routeId)
    if (!trip || !alternative || !removed) return

    const remainingRoutes = alternative.routes.filter((route) => route.id !== routeId)
    const alternatives = remainingRoutes.length > 0
      ? (trip.alternatives || []).map((item) =>
          item.id === alternativeId ? { ...item, routes: remainingRoutes } : item
        )
      : (trip.alternatives || []).filter((item) => item.id !== alternativeId)
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      syncTripAlternatives({ ...current, alternatives })
    )
    set({
      ...persistTrips(updatedTrips, activeTripId),
      lastDeletedSnapshot: {
        type: 'alternative',
        tripId,
        alternative: cloneAlternative(alternative),
        alternativeIndex,
        routeName: removed.destination.name,
      },
    })
  },

  updateAlternativeRoute: (tripId, alternativeId, routeId, updates) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternative = trip?.alternatives?.find((item) => item.id === alternativeId)
    if (!trip || !alternative) return
    const localIndex = alternative.routes.findIndex((route) => route.id === routeId)
    if (localIndex < 0) return
    const built = buildAlternativeChain(trip.routes, alternative)
    if (!built) return

    const preview = previewRouteUpdate(
      built.chain,
      built.altStart + localIndex,
      normalizeRouteUpdates(updates),
      trip.calcDirection || 'forward'
    )
    const nextAltRoutes = preview.slice(built.altStart, built.altEnd)
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      updateAlternativeInTrip(current, alternativeId, (item) => ({ ...item, routes: nextAltRoutes }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  updateAlternativeEntryLeg: (tripId, alternativeId, updates) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) =>
      updateAlternativeInTrip(trip, alternativeId, (alternative) => ({
        ...alternative,
        entryLeg: mergeEntryLeg(alternative.entryLeg, updates),
      }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  addAlternativeRoute: (tripId, alternativeId, routeData = {}, refRouteId = null, position = 'after') => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternative = trip?.alternatives?.find((item) => item.id === alternativeId)
    if (!trip || !alternative) return null

    const newRoute = createDefaultRoute({
      transportType: alternative.entryLeg.transportType,
      travelDuration: alternative.entryLeg.travelDuration,
      headwayMinutes: alternative.entryLeg.headwayMinutes,
      scheduleAnchorTime: alternative.entryLeg.scheduleAnchorTime,
      cost: alternative.entryLeg.cost,
      colorTheme: 'orange',
      ...routeData,
      pointType: POINT_TYPES.normal,
      stayDuration: routeData.stayDuration !== undefined
        ? normalizeMinutes(routeData.stayDuration, 30)
        : 30,
    })

    let insertIndex = alternative.routes.length
    if (refRouteId) {
      const refIndex = alternative.routes.findIndex((route) => route.id === refRouteId)
      if (refIndex >= 0) insertIndex = position === 'before' ? refIndex : refIndex + 1
    }
    const nextRoutes = [
      ...alternative.routes.slice(0, insertIndex),
      newRoute,
      ...alternative.routes.slice(insertIndex),
    ]
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      updateAlternativeInTrip(current, alternativeId, (item) => ({ ...item, routes: nextRoutes }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
    const synced = updatedTrips.find((item) => item.id === tripId)
      ?.alternatives?.find((item) => item.id === alternativeId)
      ?.routes.find((route) => route.id === newRoute.id)
    return synced || newRoute
  },

  reorderAlternative: (tripId, alternativeId, sourceId, targetId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternative = trip?.alternatives?.find((item) => item.id === alternativeId)
    if (!trip || !alternative || sourceId === targetId) return
    const sourceIndex = alternative.routes.findIndex((route) => route.id === sourceId)
    const targetIndex = alternative.routes.findIndex((route) => route.id === targetId)
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex === sourceIndex + 1) return

    const reordered = [...alternative.routes]
    const [moved] = reordered.splice(targetIndex, 1)
    const insertAt = reordered.findIndex((route) => route.id === sourceId) + 1
    reordered.splice(insertAt, 0, moved)
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      updateAlternativeInTrip(current, alternativeId, (item) => ({ ...item, routes: reordered }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  placeAlternativeRoute: (tripId, alternativeId, routeId, position) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternative = trip?.alternatives?.find((item) => item.id === alternativeId)
    if (!trip || !alternative) return
    const fromIndex = alternative.routes.findIndex((route) => route.id === routeId)
    if (fromIndex < 0) return
    const reordered = [...alternative.routes]
    const [moved] = reordered.splice(fromIndex, 1)
    if (position === 'start') reordered.unshift(moved)
    else reordered.push(moved)
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      updateAlternativeInTrip(current, alternativeId, (item) => ({ ...item, routes: reordered }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setAlternativeFork: (tripId, alternativeId, forkRouteId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternative = trip?.alternatives?.find((item) => item.id === alternativeId)
    if (!trip || !alternative) return
    const forkIndex = trip.routes.findIndex((route) => route.id === forkRouteId)
    const joinIndex = trip.routes.findIndex((route) => route.id === alternative.joinRouteId)
    if (forkIndex < 0 || joinIndex < 0 || joinIndex <= forkIndex) return
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      updateAlternativeInTrip(current, alternativeId, (item) => ({ ...item, forkRouteId }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setAlternativeJoin: (tripId, alternativeId, joinRouteId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    const alternative = trip?.alternatives?.find((item) => item.id === alternativeId)
    if (!trip || !alternative) return
    const joinIndex = trip.routes.findIndex((route) => route.id === joinRouteId)
    const forkIndex = trip.routes.findIndex((route) => route.id === alternative.forkRouteId)
    if (joinIndex < 0 || forkIndex < 0 || joinIndex <= forkIndex) return
    const updatedTrips = updateActiveTrip(trips, tripId, (current) =>
      updateAlternativeInTrip(current, alternativeId, (item) => ({ ...item, joinRouteId }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  toggleAlternativeRouteLock: (tripId, alternativeId, routeId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) =>
      updateAlternativeInTrip(trip, alternativeId, (alternative) => ({
        ...alternative,
        routes: alternative.routes.map((route) => {
          if (route.id !== routeId) return route
          const isLocked = !route.isLocked
          return { ...route, isLocked, fixedField: isLocked ? getLockedFields(route) : [] }
        }),
      }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  pinAlternativeRouteField: (tripId, alternativeId, routeId, field) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) =>
      updateAlternativeInTrip(trip, alternativeId, (alternative) => ({
        ...alternative,
        routes: alternative.routes.map((route) => route.id === routeId
          ? { ...route, isLocked: true, fixedField: [...new Set<FixedField>([...(route.fixedField || []), field])] }
          : route
        ),
      }))
    )
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setTripDirection: (tripId, direction) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
      ...trip,
      calcDirection: direction,
      routes: recalculateRoutes(trip.routes, direction),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  recalculateTrip: (tripId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
      ...trip,
      routes: recalculateRoutes(trip.routes, trip.calcDirection || 'forward'),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  shiftTrip: (tripId, offsetMinutes) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
      ...trip,
      routes: shiftTripSchedule(trip.routes, offsetMinutes, trip.calcDirection || 'forward'),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  acceptFinishLateness: (tripId, minutes = 0) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
      ...trip,
      routes: applyAcceptedLateness(trip.routes, trip.calcDirection || 'forward', minutes),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  addRoute: (tripId, routeData = {}, refRouteId = null, position = 'after') => {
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
      dates: hasCalculatedDates && calculatedDates ? calculatedDates : (routeData.dates || createDefaultRoute().dates),
      stayDuration: hasExplicitStay
        ? normalizeMinutes(routeData.stayDuration, 60)
        : hasCalculatedDates && calculatedDates
          ? calculateStayDuration(
              calculatedDates.startDate,
              calculatedDates.startTime,
              calculatedDates.endDate,
              calculatedDates.endTime
            )
          : 60,
    })

    let updatedRoutes: Route[]
    if (refRoute) {
      const refIndex = trip.routes.findIndex((r) => r.id === refRouteId)
      const insertIndex = position === 'before' ? refIndex : refIndex + 1
      const predecessor = trip.routes[insertIndex - 1]
      const successor = trip.routes[insertIndex]
      const routesWithSplit = predecessor && successor
        ? (() => {
            const [firstLeg, secondLeg] = splitTravelDuration(getTravelDurationMinutes(predecessor))
            newRoute.travelDuration = secondLeg
            return trip.routes.map((route) => route.id === predecessor.id
              ? { ...route, travelDuration: firstLeg }
              : route
            )
          })()
        : trip.routes
      updatedRoutes = [
        ...routesWithSplit.slice(0, insertIndex),
        newRoute,
        ...routesWithSplit.slice(insertIndex),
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

    const updatedTrips = updateActiveTrip(trips, tripId, (t) => syncTripAlternatives({ ...t, routes: updatedRoutes }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
    return newRoute
  },

  changeRouteTime: (tripId, routeId, field, value) => {
    const { trips, activeTripId } = get()
    const result: RouteTimeChangeResult = { pinned: false, switchedTo: null }
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const direction = trip.calcDirection || 'forward'
      const ownerAlternative = trip.alternatives?.find((alternative) =>
        alternative.routes.some((route) => route.id === routeId)
      )
      const mainIndex = ownerAlternative ? -1 : trip.routes.findIndex((route) => route.id === routeId)
      const detachedRoute = !ownerAlternative && mainIndex < 0
        ? trip.detachedRoutes?.find((route) => route.id === routeId)
        : undefined
      const targetRoute = mainIndex >= 0
        ? trip.routes[mainIndex]
        : detachedRoute || ownerAlternative?.routes.find((route) => route.id === routeId)
      if (!targetRoute) return trip

      const pinField: FixedField | null = field === 'startTime' ? 'arrival' : field === 'endTime' ? 'departure' : null
      const shouldPin = Boolean(pinField && value)
      result.pinned = shouldPin

      const isMainRoute = !ownerAlternative && mainIndex >= 0
      const isLastMainRoute = isMainRoute && mainIndex === trip.routes.length - 1
      const isFirstMainRoute = isMainRoute && mainIndex === 0
      const finishRoute = trip.routes[trip.routes.length - 1]
      const finishAnchored = Boolean(finishRoute) && (
        finishRoute.id === routeId
          ? Boolean(value) && field !== 'endTime'
          : Boolean(finishRoute.eventTime)
            || Boolean(finishRoute.isLocked)
            || (finishRoute.fixedField || []).includes('arrival')
      )
      const switchToBackward = direction === 'forward'
        && isLastMainRoute
        && field !== 'endTime'
        && Boolean(value)
      const switchToForward = direction === 'backward'
        && isFirstMainRoute
        && field !== 'eventTime'
        && Boolean(value)
        && !finishAnchored
      const nextDirection: CalcDirection = switchToBackward ? 'backward' : switchToForward ? 'forward' : direction
      result.switchedTo = nextDirection === direction ? null : nextDirection

      const pinRoute = (route: Route): Route => shouldPin && pinField
        ? {
            ...route,
            isLocked: true,
            fixedField: [...new Set<FixedField>([...(route.fixedField || []), pinField])],
          }
        : route
      const timeUpdates: RouteUpdates = normalizeRouteUpdates(
        field === 'eventTime'
          ? { eventTime: value, acceptedLatenessMinutes: 0 }
          : { dates: { ...targetRoute.dates, [field]: value } }
      )

      if (ownerAlternative) {
        const alternatives = (trip.alternatives || []).map((alternative) => {
          if (alternative.id !== ownerAlternative.id) return alternative
          return {
            ...alternative,
            routes: alternative.routes.map((route) => route.id === routeId
              ? applyRouteUpdates(pinRoute(route), timeUpdates)
              : route
            ),
          }
        })
        return syncTripAlternatives({ ...trip, alternatives })
      }

      if (detachedRoute) {
        return {
          ...trip,
          detachedRoutes: trip.detachedRoutes?.map((route) => route.id === routeId
            ? applyRouteUpdates(pinRoute(route), timeUpdates)
            : route
          ),
        }
      }

      const pinnedRoutes = trip.routes.map((route) => route.id === routeId ? pinRoute(route) : route)
      const routes = previewRouteUpdate(pinnedRoutes, mainIndex, timeUpdates, nextDirection)
      return syncTripAlternatives({ ...trip, calcDirection: nextDirection, routes })
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
    return result
  },

  updateRoute: (tripId, routeId, updates) => {
    const { trips, activeTripId } = get()
    const normalizedUpdates = normalizeRouteUpdates(updates)

    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const changedIndex = trip.routes.findIndex((r) => r.id === routeId)
      if (changedIndex >= 0) {
        const routes = previewRouteUpdate(trip.routes, changedIndex, normalizedUpdates, trip.calcDirection || 'forward')
        return syncTripAlternatives({ ...trip, routes })
      }
      if (!trip.detachedRoutes?.some((route) => route.id === routeId)) return trip
      return {
        ...trip,
        detachedRoutes: trip.detachedRoutes.map((route) =>
          route.id === routeId ? applyRouteUpdates(route, normalizedUpdates) : route
        ),
      }
    })

    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  updateRouteStays: (tripId, stays) => {
    const { trips, activeTripId } = get()
    const stayMap = new Map(stays.map((stay) => [stay.routeId, Math.max(0, Math.round(stay.stayDuration))]))
    if (stayMap.size === 0) return
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const routes = trip.routes.map((route) =>
        stayMap.has(route.id) ? { ...route, stayDuration: stayMap.get(route.id)! } : route
      )
      return syncTripAlternatives({
        ...trip,
        routes: recalculateRoutes(routes, trip.calcDirection || 'forward'),
      })
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  deleteRoute: (tripId, routeId) => {
    const { trips, activeTripId } = get()
    const targetTrip = trips.find((t) => t.id === tripId)
    const removedMainRoute = targetTrip?.routes.find((r) => r.id === routeId)
    const removedDetachedRoute = targetTrip?.detachedRoutes?.find((r) => r.id === routeId)
    const removedRoute = removedMainRoute || removedDetachedRoute
    const updatedTrips = trips
      .map((trip): Trip | null => {
        if (trip.id !== tripId) return trip
        if (removedDetachedRoute) {
          return {
            ...trip,
            detachedRoutes: (trip.detachedRoutes || []).filter((r) => r.id !== routeId),
          }
        }
        const routes = trip.routes.filter((r) => r.id !== routeId)
        return routes.length > 0
          ? syncTripAlternatives({ ...trip, routes: recalculateRoutes(routes, trip.calcDirection || 'forward') })
          : null
      })
      .filter((trip): trip is Trip => Boolean(trip))

    const nextActiveId = !updatedTrips.some((t) => t.id === tripId)
      ? (updatedTrips[0]?.id || null)
      : activeTripId

    set({
      ...persistTrips(updatedTrips, nextActiveId),
      lastDeletedSnapshot: removedRoute && targetTrip
        ? {
            type: 'route',
            tripId,
            routes: targetTrip.routes,
            detachedRoutes: targetTrip.detachedRoutes,
            layout: targetTrip.layout,
            alternatives: targetTrip.alternatives?.map(cloneAlternative),
            routeName: removedRoute.destination?.name,
          }
        : null,
    })
  },

  deleteRoutes: (tripId, routeIds) => {
    const { trips, activeTripId } = get()
    const targetTrip = trips.find((t) => t.id === tripId)
    if (!targetTrip) return
    const idSet = new Set(routeIds)
    const routes = targetTrip.routes.filter((r) => !idSet.has(r.id))
    const removedCount = targetTrip.routes.length - routes.length
    if (removedCount === 0) return

    const updatedTrips = routes.length > 0
      ? updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
          ...trip,
          routes: recalculateRoutes(routes, trip.calcDirection || 'forward'),
        }))
      : trips.filter((t) => t.id !== tripId)
    const nextActiveId = !updatedTrips.some((t) => t.id === tripId)
      ? (updatedTrips[0]?.id || null)
      : activeTripId

    set({
      ...persistTrips(updatedTrips, nextActiveId),
      lastDeletedSnapshot: {
        type: 'route',
        tripId,
        routes: targetTrip.routes,
        detachedRoutes: targetTrip.detachedRoutes,
        layout: targetTrip.layout,
        alternatives: targetTrip.alternatives?.map(cloneAlternative),
        routeName: removedCount > 1 ? `${removedCount} точек` : undefined,
      },
    })
  },

  duplicateRoute: (tripId, routeId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((t) => t.id === tripId)
    if (!trip) return null

    const mainIndex = trip.routes.findIndex((r) => r.id === routeId)
    if (mainIndex >= 0) {
      const source = trip.routes[mainIndex]
      const isEndpoint = source.pointType !== POINT_TYPES.normal
      const copy: Route = {
        ...source,
        id: nanoid(),
        pointType: isEndpoint ? POINT_TYPES.normal : source.pointType,
        colorTheme: isEndpoint ? 'white' as const : source.colorTheme,
        fixedField: [],
        isLocked: false,
        destination: {
          ...source.destination,
          name: source.destination.name ? `${source.destination.name} (копия)` : '',
        },
        dates: { ...source.dates },
      }
      const routes = [...trip.routes]
      routes.splice(mainIndex + 1, 0, copy)
      const updatedTrips = updateActiveTrip(trips, tripId, (t) => syncTripAlternatives({
        ...t,
        routes: recalculateRoutes(routes, t.calcDirection || 'forward'),
      }))
      set({ ...persistTrips(updatedTrips, activeTripId) })
      return copy
    }

    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((r) => r.id === routeId)
    )
    const altSource = ownerAlternative?.routes.find((r) => r.id === routeId)
    if (!ownerAlternative || !altSource) return null
    const created = get().addAlternativeRoute(
      tripId,
      ownerAlternative.id,
      {
        destination: {
          ...altSource.destination,
          name: altSource.destination.name ? `${altSource.destination.name} (копия)` : '',
        },
        stayDuration: altSource.stayDuration,
        notes: altSource.notes,
        cost: altSource.cost,
      },
      routeId,
      'after'
    )
    return created
  },

  detachRoute: (tripId, routeId) => {
    const { trips, activeTripId } = get()
    const targetTrip = trips.find((t) => t.id === tripId)
    if (!targetTrip || targetTrip.routes.length < 2) return null
    const detached = detachRouteFromChain(targetTrip.routes, routeId)
    if (!detached) return null

    const layoutWithoutRoute = { ...(targetTrip.layout || {}) }
    delete layoutWithoutRoute[routeId]
    const mainPositions = resolveRoutePositions(detached.routes, layoutWithoutRoute, {})
    const nextDetachedRoutes = [...(targetTrip.detachedRoutes || []), detached.detachedRoute]
    const detachedPositions = resolveDetachedPositions(
      nextDetachedRoutes,
      layoutWithoutRoute,
      {},
      detached.routes,
      mainPositions
    )
    const nextTrip: Trip = syncTripAlternatives({
      ...targetTrip,
      routes: recalculateRoutes(detached.routes, targetTrip.calcDirection || 'forward'),
      detachedRoutes: nextDetachedRoutes,
      layout: {
        ...layoutWithoutRoute,
        [routeId]: detachedPositions[routeId],
      },
    })
    const updatedTrips = updateActiveTrip(trips, tripId, () => nextTrip)
    set({
      ...persistTrips(updatedTrips, activeTripId),
      lastDeletedSnapshot: {
        type: 'route',
        tripId,
        routes: targetTrip.routes,
        detachedRoutes: targetTrip.detachedRoutes,
        layout: targetTrip.layout,
        alternatives: targetTrip.alternatives?.map(cloneAlternative),
        routeName: detached.detachedRoute.destination?.name,
      },
    })
    return detached.detachedRoute
  },

  connectRoutes: (tripId, sourceId, targetId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((t) => t.id === tripId)
    if (!trip || sourceId === targetId) return
    const sourceIndex = trip.routes.findIndex((r) => r.id === sourceId)
    const targetIndex = trip.routes.findIndex((r) => r.id === targetId)
    const detachedRoutes = trip.detachedRoutes || []
    const detachedSourceIndex = detachedRoutes.findIndex((r) => r.id === sourceId)
    const detachedTargetIndex = detachedRoutes.findIndex((r) => r.id === targetId)

    if (sourceIndex >= 0 && detachedTargetIndex >= 0) {
      const detachedRoute = detachedRoutes[detachedTargetIndex]
      const nextRoutes = insertDetachedRoute(trip.routes, detachedRoute, sourceIndex + 1)
      const nextDetached = detachedRoutes.filter((r) => r.id !== targetId)
      const updatedTrips = updateActiveTrip(trips, tripId, (t) => syncTripAlternatives({
        ...t,
        routes: recalculateRoutes(nextRoutes, t.calcDirection || 'forward'),
        detachedRoutes: nextDetached,
      }))
      set({ ...persistTrips(updatedTrips, activeTripId) })
      return
    }

    if (detachedSourceIndex >= 0 && targetIndex >= 0) {
      const detachedRoute = detachedRoutes[detachedSourceIndex]
      const nextRoutes = insertDetachedRoute(trip.routes, detachedRoute, targetIndex)
      const nextDetached = detachedRoutes.filter((r) => r.id !== sourceId)
      const updatedTrips = updateActiveTrip(trips, tripId, (t) => syncTripAlternatives({
        ...t,
        routes: recalculateRoutes(nextRoutes, t.calcDirection || 'forward'),
        detachedRoutes: nextDetached,
      }))
      set({ ...persistTrips(updatedTrips, activeTripId) })
      return
    }

    if (sourceIndex < 0 || targetIndex < 0 || targetIndex === sourceIndex + 1) return

    const reordered = [...trip.routes]
    const [moved] = reordered.splice(targetIndex, 1)
    const insertAt = reordered.findIndex((r) => r.id === sourceId) + 1
    reordered.splice(insertAt, 0, moved)

    const updatedTrips = updateActiveTrip(trips, tripId, (t) => syncTripAlternatives({
      ...t,
      routes: recalculateRoutes(reordered, t.calcDirection || 'forward'),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  insertRouteOnEdge: (tripId, routeId, sourceId, targetId, position) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((item) => item.id === tripId)
    if (!trip || routeId === sourceId || routeId === targetId) return
    const movingRoute = trip.routes.find((route) => route.id === routeId)
      || trip.detachedRoutes?.find((route) => route.id === routeId)
    if (!movingRoute) return

    const remainingRoutes = trip.routes.filter((route) => route.id !== routeId)
    const sourceIndex = remainingRoutes.findIndex((route) => route.id === sourceId)
    const targetIndex = remainingRoutes.findIndex((route) => route.id === targetId)
    if (sourceIndex < 0 || targetIndex !== sourceIndex + 1) return

    const originalSourceIndex = trip.routes.findIndex((route) => route.id === sourceId)
    const originalTargetIndex = trip.routes.findIndex((route) => route.id === targetId)
    const originalRouteIndex = trip.routes.findIndex((route) => route.id === routeId)
    const reinsertingSameEdge = originalRouteIndex === originalSourceIndex + 1
      && originalTargetIndex === originalRouteIndex + 1
    const sourceRoute = remainingRoutes[sourceIndex]
    let splitSource = sourceRoute
    let insertedRoute = movingRoute
    if (!reinsertingSameEdge) {
      const [firstLeg, secondLeg] = splitTravelDuration(getTravelDurationMinutes(sourceRoute))
      splitSource = { ...sourceRoute, travelDuration: firstLeg }
      insertedRoute = { ...movingRoute, travelDuration: secondLeg }
    }
    const nextRoutes = normalizeMainPointTypes([
      ...remainingRoutes.slice(0, targetIndex).map((route) => route.id === sourceId ? splitSource : route),
      insertedRoute,
      ...remainingRoutes.slice(targetIndex),
    ])
    const updatedTrips = updateActiveTrip(trips, tripId, (current) => syncTripAlternatives({
      ...current,
      routes: recalculateRoutes(nextRoutes, current.calcDirection || 'forward'),
      detachedRoutes: (current.detachedRoutes || []).filter((route) => route.id !== routeId),
      layout: { ...(current.layout || {}), [routeId]: position },
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  toggleRouteLock: (tripId, routeId) => {
    const { trips, activeTripId } = get()
    const toggle = (route: Route) => {
      if (route.id !== routeId) return route
      const isLocked = !route.isLocked
      return { ...route, isLocked, fixedField: isLocked ? getLockedFields(route) : [] }
    }
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
      ...trip,
      routes: trip.routes.map(toggle),
      detachedRoutes: trip.detachedRoutes?.map(toggle),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  pinRouteField: (tripId, routeId, field) => {
    const { trips, activeTripId } = get()
    const pin = (route: Route) => route.id === routeId
      ? { ...route, isLocked: true, fixedField: [...new Set<FixedField>([...(route.fixedField || []), field])] }
      : route
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => syncTripAlternatives({
      ...trip,
      routes: trip.routes.map(pin),
      detachedRoutes: trip.detachedRoutes?.map(pin),
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  reverseTrip: (tripId) => {
    const { trips, activeTripId } = get()
    const trip = trips.find((t) => t.id === tripId)
    if (!trip || trip.routes.length < 2) return
    const old = trip.routes
    const n = old.length
    const oldStart = old[0]
    const oldFinish = old[n - 1]
    const swapField = (field: FixedField): FixedField =>
      field === 'arrival' ? 'departure' : field === 'departure' ? 'arrival' : field

    const reversed: Route[] = old.map((_route, i) => {
      const mirrored = old[n - 1 - i]
      const donor = i < n - 1 ? old[n - 2 - i] : null
      const isNewStart = i === 0
      const isNewFinish = i === n - 1
      return {
        ...mirrored,
        pointType: isNewStart
          ? POINT_TYPES.start
          : isNewFinish
            ? POINT_TYPES.finish
            : mirrored.pointType !== POINT_TYPES.normal
              ? POINT_TYPES.normal
              : mirrored.pointType,
        colorTheme: isNewStart || isNewFinish
          ? 'gray' as const
          : mirrored.colorTheme === 'gray' ? 'white' as const : mirrored.colorTheme,
        transportType: donor ? donor.transportType : mirrored.transportType,
        travelDuration: donor ? donor.travelDuration : 0,
        headwayMinutes: donor ? donor.headwayMinutes : 0,
        scheduleAnchorTime: donor ? donor.scheduleAnchorTime : mirrored.scheduleAnchorTime,
        waitMinutes: donor ? donor.waitMinutes : 0,
        cost: donor ? donor.cost : 0,
        details: donor ? donor.details : '',
        fixedField: (mirrored.fixedField || []).map(swapField),
        eventTime: isNewFinish ? oldFinish.eventTime : mirrored.eventTime,
        stayDuration: isNewStart ? oldStart.stayDuration : isNewFinish ? 0 : mirrored.stayDuration,
        preEventBufferMinutes: isNewFinish ? oldFinish.preEventBufferMinutes : 0,
      }
    })

    const updatedTrips = updateActiveTrip(trips, tripId, (t) => syncTripAlternatives({
      ...t,
      routes: recalculateRoutes(reversed, t.calcDirection || 'forward'),
      alternatives: [],
      layout: undefined,
    }))
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  undo: () => {
    const entry = historyPast.pop()
    if (!entry) return
    const { trips, activeTripId } = get()
    historyFuture.push({ trips, activeTripId })
    isTimeTravel = true
    set({ ...persistTrips(entry.trips, entry.activeTripId) })
    isTimeTravel = false
  },

  redo: () => {
    const entry = historyFuture.pop()
    if (!entry) return
    const { trips, activeTripId } = get()
    historyPast.push({ trips, activeTripId })
    isTimeTravel = true
    set({ ...persistTrips(entry.trips, entry.activeTripId) })
    isTimeTravel = false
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
            colorTheme: r.colorTheme === 'gray' ? 'white' as const : r.colorTheme,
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
      return syncTripAlternatives({ ...trip, routes: recalculateRoutes(routes, trip.calcDirection || 'forward') })
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  setRouteColorTheme: (tripId, routeId, colorTheme) => {
    const { trips, activeTripId } = get()
    const recolor = (route: Route) => (route.id === routeId ? { ...route, colorTheme } : route)
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => ({
      ...trip,
      routes: trip.routes.map(recolor),
      detachedRoutes: trip.detachedRoutes?.map(recolor),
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
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const seeded = seedChecklist(trip)
      return {
        ...seeded,
        checklist: seeded.checklist.map((item) =>
          item.id === itemId ? { ...item, done: !item.done } : item
        ),
      }
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  addChecklistItem: (tripId, label) => {
    const trimmed = (label || '').trim()
    if (!trimmed) return
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const seeded = seedChecklist(trip)
      return {
        ...seeded,
        checklist: [...seeded.checklist, { id: nanoid(), label: trimmed, done: false }],
      }
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },

  deleteChecklistItem: (tripId, itemId) => {
    const { trips, activeTripId } = get()
    const updatedTrips = updateActiveTrip(trips, tripId, (trip) => {
      const seeded = seedChecklist(trip)
      return {
        ...seeded,
        checklist: seeded.checklist.filter((item) => item.id !== itemId),
      }
    })
    set({ ...persistTrips(updatedTrips, activeTripId) })
  },
}))

useTripStore.subscribe((state, previousState) => {
  if (isTimeTravel || state.trips === previousState.trips) return
  historyPast.push({ trips: previousState.trips, activeTripId: previousState.activeTripId })
  if (historyPast.length > HISTORY_LIMIT) historyPast.shift()
  historyFuture.length = 0
})

export type { TripDraft }
