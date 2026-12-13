import { format, addDays } from 'date-fns'
import { nanoid } from 'nanoid'
import { POINT_TYPES } from '../constants/themes'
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

export function cloneTrip(trip) {
  return createDefaultTrip({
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
