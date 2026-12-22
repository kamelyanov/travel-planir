import { format, addDays } from 'date-fns'
import { nanoid } from 'nanoid'
import { POINT_TYPES } from '../constants/themes'
import { DEMO_TRIP } from '../data/demoTrip'
import { TRIP_TEMPLATES } from '../data/tripTemplates'
import type { FixedField, Route, RouteDraft, Trip, TripDraft } from '../types'
import { getTripSummary, recalculateRoutes } from '../utils/timeUtils'

export function createDefaultRoute(overrides: RouteDraft = {}): Route {
  const { destination, dates, fixedField, ...rest } = overrides
  return {
    id: nanoid(),
    destination: { name: '', address: '', ...(destination || {}) },
    dates: {
      startDate: '',
      endDate: '',
      startTime: '',
      endTime: '',
      ...(dates || {}),
    },
    travelDuration: 60,
    headwayMinutes: 0,
    scheduleAnchorTime: '00:00',
    waitMinutes: 0,
    preEventBufferMinutes: 0,
    eventDate: '',
    eventTime: '',
    stayDuration: 60,
    cost: 0,
    notes: '',
    details: '',
    status: 'draft',
    priority: 'medium',
    pointType: POINT_TYPES.normal,
    isFixedTime: false,
    fixedField: fixedField ? [...fixedField] : [],
    isLocked: false,
    isNew: false,
    colorTheme: 'white',
    transportType: 'walking',
    creationOrder: Date.now(),
    ...rest,
  }
}

export function createDefaultTrip(overrides: TripDraft = {}): Trip {
  return {
    id: nanoid(),
    title: '',
    currency: '₽',
    routes: [],
    calcDirection: 'forward',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

export function getTripDisplayTitle(trip: Pick<Trip, 'title' | 'routes'>): string {
  const summary = getTripSummary(trip)
  if (trip.title) return trip.title
  if (trip.routes.length > 1 && summary.origin && summary.destination) {
    return `${summary.origin} — ${summary.destination}`
  }
  return trip.routes[0]?.destination?.name || 'Новая поездка'
}

export function instantiateTemplate(templateId: string, { isDemo = false }: { isDemo?: boolean } = {}): Trip {
  const template = TRIP_TEMPLATES.find((item) => item.id === templateId) || TRIP_TEMPLATES[0]
  const today = new Date()
  const targetDate = format(isDemo ? addDays(today, 1) : today, 'yyyy-MM-dd')
  const forwardStart = isDemo ? '10:00' : '09:00'

  const routes = template.routes.map((spec) => {
    const isStart = spec.pointType === POINT_TYPES.start
    const hasEvent = Boolean(spec.eventTime)
    const fixedField: FixedField[] = hasEvent ? ['arrival'] : []
    return createDefaultRoute({
      ...spec,
      destination: { ...spec.destination },
      dates: {
        startDate: targetDate,
        endDate: targetDate,
        startTime: isStart && template.calcDirection === 'forward' ? forwardStart : '00:00',
        endTime: '',
      },
      eventDate: hasEvent ? targetDate : '',
      fixedField,
    })
  })

  return createDefaultTrip({
    title: isDemo ? `Демо: ${template.title}` : template.title,
    calcDirection: template.calcDirection,
    routes: recalculateRoutes(routes, template.calcDirection),
  })
}

export function createDemoTrip(): Trip {
  const targetDate = format(addDays(new Date(), 1), 'yyyy-MM-dd')
  const routes = DEMO_TRIP.routes.map((spec) => {
    const { lockedDepartureTime, ...routeSpec } = spec
    void lockedDepartureTime
    return createDefaultRoute({
      ...routeSpec,
      destination: { ...spec.destination },
      dates: {
        startDate: targetDate,
        endDate: targetDate,
        startTime: spec.pointType === POINT_TYPES.start ? '09:00' : '00:00',
        endTime: '',
      },
      eventDate: spec.eventTime ? targetDate : '',
      fixedField: spec.fixedField || [],
    })
  })

  const lastRoute = routes[routes.length - 1]
  lastRoute.fixedField = [...new Set<FixedField>([...lastRoute.fixedField, 'arrival'])]

  const calculated = recalculateRoutes(routes, DEMO_TRIP.calcDirection)
  const lockedIndex = DEMO_TRIP.lockedRouteIndex
  if (!calculated[lockedIndex]) return wrapDemoTrip(calculated)

  // Закрепляем уже рассчитанные времена средней точки (и её выход по расписанию)
  // и пересчитываем ещё раз: так демо показывает и закрепление, и реальное ожидание транспорта.
  const pinnedRoutes = calculated.map((route, index) => {
    if (index !== lockedIndex) return route
    const spec = DEMO_TRIP.routes[index]
    return {
      ...route,
      dates: spec.lockedDepartureTime
        ? { ...route.dates, endDate: route.dates.endDate || route.dates.startDate, endTime: spec.lockedDepartureTime }
        : route.dates,
      isLocked: true,
      fixedField: [...new Set<FixedField>([...(route.fixedField || []), 'arrival', 'departure'])],
    }
  })

  return wrapDemoTrip(recalculateRoutes(pinnedRoutes, DEMO_TRIP.calcDirection))
}

function wrapDemoTrip(routes: Route[]): Trip {
  return createDefaultTrip({
    title: DEMO_TRIP.title,
    isDemo: true,
    currency: DEMO_TRIP.currency,
    calcDirection: DEMO_TRIP.calcDirection,
    checklist: DEMO_TRIP.checklist.map((item) => ({ id: nanoid(), ...item })),
    routes,
  })
}

export function cloneTrip(trip: Trip): Trip {
  const routeIdMap = new Map<string, string>()
  const routes = trip.routes.map((route) => {
    const id = nanoid()
    routeIdMap.set(route.id, id)
    return createDefaultRoute({
      ...route,
      id,
      destination: { ...route.destination },
      dates: { ...route.dates },
      fixedField: [...(route.fixedField || [])],
    })
  })
  const detachedRoutes = trip.detachedRoutes?.map((route) => createDefaultRoute({
    ...route,
    id: nanoid(),
    destination: { ...route.destination },
    dates: { ...route.dates },
    fixedField: [...(route.fixedField || [])],
  }))
  const alternatives = trip.alternatives?.map((alternative) => ({
    ...alternative,
    id: nanoid(),
    forkRouteId: routeIdMap.get(alternative.forkRouteId) || alternative.forkRouteId,
    joinRouteId: routeIdMap.get(alternative.joinRouteId) || alternative.joinRouteId,
    entryLeg: { ...alternative.entryLeg },
    routes: alternative.routes.map((route) => createDefaultRoute({
      ...route,
      id: nanoid(),
      destination: { ...route.destination },
      dates: { ...route.dates },
      fixedField: [...(route.fixedField || [])],
    })),
    layout: undefined,
  }))

  return createDefaultTrip({
    ...trip,
    id: nanoid(),
    title: `${getTripDisplayTitle(trip)} (копия)`,
    createdAt: new Date().toISOString(),
    layout: undefined,
    routes,
    detachedRoutes,
    alternatives,
  })
}
