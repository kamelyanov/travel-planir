import { format, addDays } from 'date-fns'
import { nanoid } from 'nanoid'
import { POINT_TYPES } from '../constants/themes'
import { DEMO_TRIP } from '../data/demoTrip'
import { TRIP_TEMPLATES } from '../data/tripTemplates'
import { getTripSummary, recalculateRoutes } from '../utils/timeUtils'

export function createDefaultRoute(overrides = {}) {
  return {
    id: nanoid(),
    destination: { name: '', address: '' },
    dates: {
      startDate: '',
      endDate: '',
      startTime: '',
      endTime: '',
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
    fixedField: [],
    isLocked: false,
    isNew: false,
    colorTheme: 'white',
    transportType: 'walking',
    creationOrder: Date.now(),
    ...overrides,
  }
}

export function createDefaultTrip(overrides = {}) {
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

export function getTripDisplayTitle(trip) {
  const summary = getTripSummary(trip)
  if (trip.title) return trip.title
  if (trip.routes.length > 1 && summary.origin && summary.destination) {
    return `${summary.origin} — ${summary.destination}`
  }
  return trip.routes[0]?.destination?.name || 'Новая поездка'
}

export function instantiateTemplate(templateId, { isDemo = false } = {}) {
  const template = TRIP_TEMPLATES.find((item) => item.id === templateId) || TRIP_TEMPLATES[0]
  const today = new Date()
  const targetDate = format(isDemo ? addDays(today, 1) : today, 'yyyy-MM-dd')
  const forwardStart = isDemo ? '10:00' : '09:00'

  const routes = template.routes.map((spec) => {
    const isStart = spec.pointType === POINT_TYPES.start
    const hasEvent = Boolean(spec.eventTime)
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
      fixedField: hasEvent ? ['arrival'] : [],
    })
  })

  return createDefaultTrip({
    title: isDemo ? `Демо: ${template.title}` : template.title,
    calcDirection: template.calcDirection,
    routes: recalculateRoutes(routes, template.calcDirection),
  })
}

export function createDemoTrip() {
  const targetDate = format(addDays(new Date(), 1), 'yyyy-MM-dd')
  const routes = DEMO_TRIP.routes.map((spec) => {
    const route = createDefaultRoute({
      ...spec,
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
    delete route.lockedDepartureTime
    return route
  })

  const lastRoute = routes[routes.length - 1]
  lastRoute.fixedField = [...new Set([...lastRoute.fixedField, 'arrival'])]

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
      fixedField: [...new Set([...(route.fixedField || []), 'arrival', 'departure'])],
    }
  })

  return wrapDemoTrip(recalculateRoutes(pinnedRoutes, DEMO_TRIP.calcDirection))
}

function wrapDemoTrip(routes) {
  return createDefaultTrip({
    title: DEMO_TRIP.title,
    isDemo: true,
    currency: DEMO_TRIP.currency,
    calcDirection: DEMO_TRIP.calcDirection,
    checklist: DEMO_TRIP.checklist.map((item) => ({ id: nanoid(), ...item })),
    routes,
  })
}

export function cloneTrip(trip) {  return createDefaultTrip({
    ...trip,
    id: nanoid(),
    title: `${getTripDisplayTitle(trip)} (копия)`,
    createdAt: new Date().toISOString(),
    routes: trip.routes.map((route) => createDefaultRoute({
      ...route,
      id: nanoid(),
      destination: { ...route.destination },
      dates: { ...route.dates },
      fixedField: [...(route.fixedField || [])],
    })),
  })
}
