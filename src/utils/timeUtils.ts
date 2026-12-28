import { format, parse, isValid, addMinutes, differenceInMinutes, startOfDay } from 'date-fns'
import { ru } from 'date-fns/locale'
import type {
  CalcDirection,
  FeasibilityResult,
  LiveStatus,
  Route,
  RouteTimeConflict,
  RouteTimingInsight,
  RouteUpdatePosition,
  RouteUpdates,
  Trip,
  TripSummary,
} from '../types'

const DEFAULT_TRAVEL_MINUTES = 60
const DEFAULT_STAY_MINUTES = 60
export const MIN_START_HOUR = 5

type DateInput = string | null | undefined
type RouteLike = Partial<Route> & { dates?: Partial<Route['dates']> }

export function formatTime(dateStr: string): string {
  if (!dateStr) return '--:--'
  const date = new Date(dateStr)
  return isValid(date) ? format(date, 'HH:mm') : '--:--'
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  return isValid(date) ? format(date, 'dd.MM.yyyy') : ''
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return ''
  const date = parse(dateStr, 'yyyy-MM-dd', new Date())
  return isValid(date) ? format(date, 'd MMM', { locale: ru }).replace(/\./g, '') : ''
}

export function formatTransferTimes(from: Route, to: Route): string {
  const fromDate = formatShortDate(from.dates.endDate)
  const toDate = formatShortDate(to.dates.startDate)
  const fromTime = from.dates.endTime || '--:--'
  const toTime = to.dates.startTime || '--:--'
  const left = fromDate ? `${fromDate}, ${fromTime}` : fromTime
  const right = toDate && toDate !== fromDate ? `${toDate}, ${toTime}` : toTime
  return `${left} → ${right}`
}

export function formatDuration(minutes: number | string | null | undefined): string {
  const total = Math.max(0, Math.round(Number(minutes) || 0))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const mins = total % 60

  if (days > 0) return `${days} д ${hours} ч ${mins} мин`
  if (hours === 0) return `${mins} мин`
  if (mins === 0) return `${hours} ч`
  return `${hours} ч ${mins} мин`
}

export function parseDuration(str: string | null | undefined): number {
  if (!str) return 0
  const days = Number(str.match(/(\d+)\s*д/)?.[1] || 0)
  const hours = Number(str.match(/(\d+)\s*ч/)?.[1] || 0)
  const minutes = Number(str.match(/(\d+)\s*м/)?.[1] || 0)
  return days * 1440 + hours * 60 + minutes
}

export function createDateTime(dateStr: DateInput, timeStr: DateInput): Date | null {
  if (!dateStr || !timeStr) return null
  const parsed = parse(`${dateStr} ${timeStr}`, 'yyyy-MM-dd HH:mm', new Date())
  return isValid(parsed) ? parsed : null
}

export function normalizeMinutes(value: unknown, fallback = 0): number {
  if (value == null || value === '') return fallback
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : fallback
}

export function normalizeTravelDuration(value: unknown, fallback = DEFAULT_TRAVEL_MINUTES): number {
  if (value && typeof value === 'object') {
    const legacy = value as { hours?: unknown; minutes?: unknown }
    if (legacy.hours == null && legacy.minutes == null) return fallback
    return normalizeMinutes(legacy.hours, 0) * 60 + normalizeMinutes(legacy.minutes, 0)
  }
  return normalizeMinutes(value, fallback)
}

export function getTravelDurationMinutes(route?: RouteLike | null): number {
  return normalizeTravelDuration(route?.travelDuration)
}

export function splitTravelDuration(total: unknown): [number, number] {
  const normalized = normalizeMinutes(total, 0)
  const first = Math.floor(normalized / 2)
  return [first, normalized - first]
}

export function getHeadwayMinutes(route?: RouteLike | null): number {
  return normalizeMinutes(route?.headwayMinutes, 0)
}

export function getWaitMinutes(route?: RouteLike | null): number {
  return normalizeMinutes(route?.waitMinutes, 0)
}

export function getPreEventBufferMinutes(route?: RouteLike | null): number {
  return normalizeMinutes(route?.preEventBufferMinutes, 0)
}

export function getAcceptedLatenessMinutes(route?: RouteLike | null): number {
  return normalizeMinutes(route?.acceptedLatenessMinutes, 0)
}

export function getRouteStart(route?: RouteLike | null): Date | null {
  return createDateTime(route?.dates?.startDate, route?.dates?.startTime)
}

export function getRouteEnd(route?: RouteLike | null): Date | null {
  return createDateTime(route?.dates?.endDate, route?.dates?.endTime)
}

function getRouteReady(route: RouteLike): Date | null {
  const start = getRouteStart(route)
  if (!start) return null
  const stay = route.pointType === 'finish' || route.pointType === 'start' ? 0 : (route.stayDuration || 0)
  return addMinutes(start, stay)
}

export function getPreparationStart(route?: RouteLike | null): Date | null {
  const departure = getRouteEnd(route) || getRouteStart(route)
  return route?.pointType === 'start' && departure
    ? addMinutes(departure, -normalizeMinutes(route.stayDuration, 0))
    : getRouteStart(route)
}

export function getPreparationTime(route?: RouteLike | null): string {
  const preparationStart = getPreparationStart(route)
  return preparationStart ? format(preparationStart, 'HH:mm') : ''
}

function getEventDateTime(route?: RouteLike | null): Date | null {
  return createDateTime(route?.eventDate || route?.dates?.startDate, route?.eventTime)
}

export function getActualArrivalBufferMinutes(route?: RouteLike | null): number | null {
  const event = getEventDateTime(route)
  const arrival = getRouteStart(route)
  return event && arrival ? differenceInMinutes(event, arrival) : null
}

function toDateFields(date: Date): { date: string; time: string } {
  return {
    date: format(date, 'yyyy-MM-dd'),
    time: format(date, 'HH:mm'),
  }
}

function setRouteDateTime(route: Route, field: 'start' | 'end', date: Date | null): void {
  if (!date) return
  const fields = toDateFields(date)
  if (field === 'start') {
    route.dates.startDate = fields.date
    route.dates.startTime = fields.time
  } else {
    route.dates.endDate = fields.date
    route.dates.endTime = fields.time
  }
}

export function signedDiffMinutes(start: Date | null, end: Date | null): number | null {
  if (!start || !end) return null
  return differenceInMinutes(end, start)
}

function minutesBetween(start: Date | null, end: Date | null): number | null {
  return signedDiffMinutes(start, end)
}

export function calculateStayDuration(arrivalDate: DateInput, arrivalTime: DateInput, departureDate: DateInput, departureTime: DateInput): number {
  return minutesBetween(
    createDateTime(arrivalDate, arrivalTime),
    createDateTime(departureDate, departureTime)
  ) ?? 0
}

export function calculateTravelDuration(prevRoute: RouteLike, nextRoute: RouteLike): number | null {
  return minutesBetween(getRouteEnd(prevRoute), getRouteStart(nextRoute))
}

function parseClockMinutes(timeStr: string | null | undefined): number {
  const match = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return 0
  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : 0
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}

/**
 * Возвращает ближайшее отправление по интервалу: вперёд — не раньше readyTime,
 * назад — не позже latestReadyTime. Без интервала время не меняется.
 */
export function snapToSchedule(route: RouteLike, time: Date | null, direction: CalcDirection = 'forward'): Date | null {
  const headway = getHeadwayMinutes(route)
  if (!time || !headway) return time

  const anchor = parseClockMinutes(route.scheduleAnchorTime || '00:00')
  const elapsed = differenceInMinutes(time, startOfDay(time))
  const offset = mod(elapsed - anchor, headway)
  const delta = direction === 'backward' ? -offset : (headway - offset) % headway
  return addMinutes(time, delta)
}

function syncWaitMinutes(route: Route): void {
  const ready = getRouteReady(route)
  const departure = getRouteEnd(route)
  route.waitMinutes = ready && departure
    ? Math.max(0, differenceInMinutes(departure, ready))
    : 0
}

export function getRouteTimeConflict(routes: Route[], routeIndex: number): RouteTimeConflict | null {
  const route = routes[routeIndex]
  if (!route) return null

  const arrival = getRouteStart(route)
  const departure = getRouteEnd(route)
  const ready = getRouteReady(route)
  const fixed = route.fixedField || []
  const departurePinned = fixed.includes('departure')
  const arrivalPinned = fixed.includes('arrival')

  if (arrival && departure && ready && departure < ready) {
    return {
      type: 'stay',
      deficitMinutes: differenceInMinutes(ready, departure),
      field: departurePinned ? 'departure' : arrivalPinned ? 'arrival' : 'duration',
    }
  }

  if (routeIndex > 0) {
    const previousDeparture = getRouteEnd(routes[routeIndex - 1])
    if (previousDeparture && arrival && arrival < previousDeparture) {
      return {
        type: 'travel',
        deficitMinutes: differenceInMinutes(previousDeparture, arrival),
        field: arrivalPinned ? 'arrival' : fixed.includes('departure') ? 'departure' : 'travelDuration',
      }
    }
  }

  return null
}

export function hasTimeConflict(routes: Route[], routeIndex: number): boolean {
  return Boolean(getRouteTimeConflict(routes, routeIndex))
}

function getFixedDeadline(route: Route): Date | null {
  const start = getRouteStart(route)
  const end = getRouteEnd(route)
  const event = getEventDateTime(route)
  if (event) {
    const accepted = getAcceptedLatenessMinutes(route)
    return accepted > 0 ? addMinutes(event, accepted) : event
  }
  if (route.fixedField?.includes('departure') && end) {
    return addMinutes(end, -(route.stayDuration || 0))
  }
  if (route.fixedField?.includes('arrival') && start) return start
  return null
}

export function getRouteTimingInsights(routes: Route[]): Array<RouteTimingInsight | null> {
  return routes.map((_, targetIndex): RouteTimingInsight | null => {
    const anchorIndexes = [
      ...Array.from({ length: routes.length - targetIndex - 1 }, (_, offset) => routes.length - 1 - offset),
      targetIndex,
    ]
    for (const anchorIndex of anchorIndexes) {
      const anchor = getFixedDeadline(routes[anchorIndex])
      if (!anchor) continue

      let latestStart = anchor
      for (let index = anchorIndex; index > targetIndex; index--) {
        const previous = routes[index - 1]
        const previousStay = previous.pointType === 'finish' || previous.pointType === 'start' ? 0 : normalizeMinutes(previous.stayDuration, 0)
        const latestReady = addMinutes(latestStart, -getTravelDurationMinutes(previous))
        const latestDeparture = snapToSchedule(previous, latestReady, 'backward') ?? latestReady
        latestStart = addMinutes(latestDeparture, -previousStay)
      }

      const target = routes[targetIndex]
      const start = getRouteStart(target)
      const slackMinutes = start ? differenceInMinutes(latestStart, start) : 0
      const stayDuration = target.pointType === 'finish' ? 0 : normalizeMinutes(target.stayDuration, 0)
      return {
        slackMinutes,
        maxStayMinutes: Math.max(0, stayDuration + slackMinutes),
        hasConflict: Boolean(start && slackMinutes < 0),
      }
    }
    return null
  })
}

export function getTimeConflicts(routes: Route[]): number[] {
  const insights = getRouteTimingInsights(routes)
  return routes
    .map((_, index) => (hasTimeConflict(routes, index) || insights[index]?.hasConflict ? index : -1))
    .filter((index) => index >= 0)
}

export function hasEventTimeError(routes: Route[], direction: CalcDirection = 'forward'): boolean {
  if (direction !== 'backward' || routes.length === 0) return false
  return !getEventDateTime(routes[routes.length - 1])
}

export function getRouteFeasibility(
  routes: Route[],
  { direction = 'forward', now = new Date(), minStartHour = MIN_START_HOUR }: { direction?: CalcDirection; now?: Date; minStartHour?: number } = {}
): FeasibilityResult {
  const insights = getRouteTimingInsights(routes)
  let shortfallMinutes = 0
  let conflictingRouteIndex = -1
  let reason: FeasibilityResult['reason'] = null

  insights.forEach((insight, index) => {
    if (insight?.hasConflict && -insight.slackMinutes > shortfallMinutes) {
      shortfallMinutes = -insight.slackMinutes
      conflictingRouteIndex = index
      reason = 'deadline'
    }
  })

  routes.forEach((_, index) => {
    const conflict = getRouteTimeConflict(routes, index)
    if (conflict && conflict.deficitMinutes > shortfallMinutes) {
      shortfallMinutes = conflict.deficitMinutes
      conflictingRouteIndex = index
      reason = conflict.type === 'stay' ? 'pinned-time' : 'travel-order'
    }
  })

  if (direction === 'backward' && routes.length > 0) {
    const start = getRouteStart(routes[0])
    if (start) {
      const lowerBound = new Date(start)
      lowerBound.setHours(minStartHour, 0, 0, 0)
      if (now && start < now) {
        const pastMinutes = differenceInMinutes(now, start)
        if (pastMinutes > shortfallMinutes) {
          shortfallMinutes = pastMinutes
          conflictingRouteIndex = 0
          reason = 'past'
        }
      }
      if (start < lowerBound) {
        const earlyMinutes = differenceInMinutes(lowerBound, start)
        if (earlyMinutes > shortfallMinutes) {
          shortfallMinutes = earlyMinutes
          conflictingRouteIndex = 0
          reason = 'lower-bound'
        }
      }
    }
  }

  return {
    hasConflict: conflictingRouteIndex >= 0,
    shortfallMinutes,
    conflictingRouteIndex,
    reason,
  }
}

export function shouldCalculateTravelDuration(prevRoute: Route | null | undefined, nextRoute: Route | null | undefined): boolean {
  if (!prevRoute || !nextRoute || prevRoute.fixedField?.includes('travelDuration')) return false
  const prevDepartureFixed = prevRoute.fixedField?.includes('departure') || false
  const nextArrivalFixed = nextRoute.fixedField?.includes('arrival') || false

  return Boolean(
    prevDepartureFixed &&
    nextArrivalFixed &&
    getRouteEnd(prevRoute) &&
    getRouteStart(nextRoute)
  )
}

export function calculateDatesForNewRoute(
  refRoute: Route,
  position: RouteUpdatePosition = 'after',
  defaultStayDuration: number | null = DEFAULT_STAY_MINUTES,
  defaultTravelDuration: number | null = null
): Route['dates'] {
  const travelMin = defaultTravelDuration ?? getTravelDurationMinutes(refRoute)
  const stayMin = defaultStayDuration ?? DEFAULT_STAY_MINUTES
  const anchor = position === 'after' ? getRouteEnd(refRoute) : getRouteStart(refRoute)

  if (!anchor) {
    return { startDate: '', startTime: '', endDate: '', endTime: '' }
  }

  const arrival = position === 'after'
    ? addMinutes(anchor, travelMin)
    : addMinutes(anchor, -(travelMin + stayMin))
  const departure = position === 'after'
    ? addMinutes(arrival, stayMin)
    : anchor
  const start = toDateFields(arrival)
  const end = toDateFields(departure)

  return {
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
  }
}

export function applyRouteUpdates(route: Route, updates: RouteUpdates): Route {
  const next: Route = {
    ...route,
    ...updates,
    dates: { ...route.dates, ...(updates.dates || {}) },
    fixedField: [...(route.fixedField || [])],
  }
  const start = getRouteStart(next)
  const end = getRouteEnd(next)

  if (updates.stayDuration !== undefined && start && next.pointType !== 'start') {
    const stay = Math.max(0, next.stayDuration || 0)
    if (next.fixedField.includes('departure') && end) {
      setRouteDateTime(next, 'start', addMinutes(end, -stay))
    } else {
      setRouteDateTime(next, 'end', addMinutes(start, stay))
    }
  } else if (updates.dates && start && end) {
    const startChanged = updates.dates.startDate !== undefined || updates.dates.startTime !== undefined
    const endChanged = updates.dates.endDate !== undefined || updates.dates.endTime !== undefined
    if (startChanged && !next.fixedField.includes('departure')) {
      setRouteDateTime(next, 'end', addMinutes(start, next.pointType === 'start' ? 0 : next.stayDuration || 0))
    } else if (endChanged || startChanged) {
      next.stayDuration = Math.max(0, calculateStayDuration(
        next.dates.startDate,
        next.dates.startTime,
        next.dates.endDate,
        next.dates.endTime
      ))
    }
  }

  return next
}

function cloneRoutes(routes: Route[], changedIndex: number): Route[] {
  return routes.map((route, index) => index === changedIndex
    ? applyRouteUpdates(route, {})
    : {
        ...route,
        dates: { ...route.dates },
        fixedField: [...(route.fixedField || [])],
      }
  )
}

function recalculateForwardRoute(route: Route, isLast = false): void {
  if (!route.fixedField.includes('departure')) {
    const ready = getRouteReady(route)
    if (ready) {
      const departure = isLast && !getHeadwayMinutes(route)
        ? ready
        : snapToSchedule(route, ready, 'forward')
      setRouteDateTime(route, 'end', departure)
    }
  }
  if (route.isOvernight && !route.fixedField.includes('departure')) {
    const start = getRouteStart(route)
    if (start) setRouteDateTime(route, 'end', nextMorningAfter(start))
  }
  syncWaitMinutes(route)
}

const OVERNIGHT_DEPARTURE_HOUR = 9

function nextMorningAfter(date: Date): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + 1)
  next.setHours(OVERNIGHT_DEPARTURE_HOUR, 0, 0, 0)
  return next
}

function morningOfDay(date: Date): Date {
  const morning = new Date(date)
  morning.setHours(OVERNIGHT_DEPARTURE_HOUR, 0, 0, 0)
  return morning
}

export function cascadeRecalculate(routes: Route[], changedIndex: number): Route[] {
  if (changedIndex < 0 || changedIndex >= routes.length) return routes

  const updated = cloneRoutes(routes, changedIndex)
  recalculateForwardRoute(updated[changedIndex], changedIndex === updated.length - 1)

  for (let i = changedIndex + 1; i < updated.length; i++) {
    const route = updated[i]
    const prevRoute = updated[i - 1]
    const prevDeparture = getRouteEnd(prevRoute)

    if (shouldCalculateTravelDuration(prevRoute, route)) {
      const travelMin = calculateTravelDuration(prevRoute, route)
      if (travelMin !== null) {
        prevRoute.travelDuration = Math.max(0, travelMin)
        if (!prevRoute.fixedField.includes('travelDuration')) {
          prevRoute.fixedField = [...prevRoute.fixedField, 'travelDuration']
        }
      }
    } else if (!route.fixedField.includes('arrival') && prevDeparture) {
      setRouteDateTime(route, 'start', addMinutes(prevDeparture, getTravelDurationMinutes(prevRoute)))
      prevRoute.fixedField = prevRoute.fixedField.filter((field) => field !== 'travelDuration')
    }

    recalculateForwardRoute(route, i === updated.length - 1)
  }

  return updated
}

function recalculateBackwardRoute(updated: Route[], index: number): void {
  const route = updated[index]
  const nextRoute = updated[index + 1]
  const nextArrival = getRouteStart(nextRoute)

  if (shouldCalculateTravelDuration(route, nextRoute)) {
    const travelMin = calculateTravelDuration(route, nextRoute)
    if (travelMin !== null) {
      route.travelDuration = Math.max(0, travelMin)
      if (!route.fixedField.includes('travelDuration')) {
        route.fixedField = [...route.fixedField, 'travelDuration']
      }
    }
    return
  }

  let departure = getRouteEnd(route)
  if (!route.fixedField.includes('departure') && nextArrival) {
    const latestReady = addMinutes(nextArrival, -getTravelDurationMinutes(route))
    departure = snapToSchedule(route, latestReady, 'backward')
    setRouteDateTime(route, 'end', departure)
    route.fixedField = route.fixedField.filter((field) => field !== 'travelDuration')
  }
  if (route.isOvernight && !route.fixedField.includes('departure') && nextArrival) {
    departure = morningOfDay(nextArrival)
    setRouteDateTime(route, 'end', departure)
  }

  if (departure) {
    const actualNextArrival = addMinutes(departure, getTravelDurationMinutes(route))
    if (!nextRoute.fixedField.includes('arrival')) {
      setRouteDateTime(nextRoute, 'start', actualNextArrival)
    }
  }

  if (!route.fixedField.includes('arrival') && departure) {
    const stay = route.pointType === 'start' ? 0 : (route.stayDuration || 0)
    setRouteDateTime(route, 'start', addMinutes(departure, -stay))
  }
  syncWaitMinutes(route)
}

export function cascadeRecalculateBackward(routes: Route[], changedIndex: number): Route[] {
  if (changedIndex <= 0 || changedIndex >= routes.length) return routes

  const updated = cloneRoutes(routes, changedIndex)
  syncWaitMinutes(updated[changedIndex])

  for (let i = changedIndex - 1; i >= 0; i--) {
    recalculateBackwardRoute(updated, i)
  }

  return updated
}

export function recalculateRoutes(routes: Route[], direction: CalcDirection = 'forward'): Route[] {
  if (routes.length === 0) return routes

  if (direction === 'backward') {
    const lastIndex = routes.length - 1
    const anchored = routes.map((route) => ({
      ...route,
      dates: { ...route.dates },
      fixedField: [...(route.fixedField || [])],
    }))
    const anchor = anchored[lastIndex]
    const event = getEventDateTime(anchor)
    const accepted = getAcceptedLatenessMinutes(anchor)
    const target = event
      ? (accepted > 0 ? addMinutes(event, accepted) : event)
      : getRouteStart(anchor)

    if (target) {
      setRouteDateTime(anchor, 'start', target)
      if (!anchor.fixedField.includes('departure')) setRouteDateTime(anchor, 'end', target)
      anchor.waitMinutes = 0
    }
    return lastIndex > 0 ? cascadeRecalculateBackward(anchored, lastIndex) : anchored
  }

  return cascadeRecalculate(routes, 0)
}

/**
 * Recalculates the route and records an explicit accepted lateness at the finish.
 * The event time itself is preserved, so the actual arrival buffer stays negative
 * and visible after the deadline conflict is acknowledged.
 */
export function applyAcceptedLateness(
  routes: Route[],
  direction: CalcDirection = 'forward',
  requestedMinutes = 0
): Route[] {
  if (routes.length === 0) return routes
  const recalculated = recalculateRoutes(routes, direction)
  const lastIndex = recalculated.length - 1
  const last = recalculated[lastIndex]
  if (!last || last.pointType !== 'finish' || !getEventDateTime(last)) return recalculated

  const actualLate = Math.max(0, -(getActualArrivalBufferMinutes(last) ?? 0))
  const accepted = Math.max(actualLate, normalizeMinutes(requestedMinutes, 0))
  const withAccepted = recalculated.map((route, index) => index === lastIndex
    ? { ...route, acceptedLatenessMinutes: accepted }
    : route)
  return recalculateRoutes(withAccepted, direction)
}

export function previewRouteUpdate(routes: Route[], changedIndex: number, updates: RouteUpdates, direction: CalcDirection = 'forward'): Route[] {
  const editedRoutes = routes.map((route, index) => index === changedIndex
    ? applyRouteUpdates(route, updates)
    : route
  )
  if (direction === 'backward') {
    return updates.dates
      ? changedIndex === 0
        ? cascadeRecalculate(editedRoutes, 0)
        : cascadeRecalculateBackward(editedRoutes, changedIndex)
      : recalculateRoutes(editedRoutes, 'backward')
  }
  return cascadeRecalculate(editedRoutes, changedIndex)
}

export function getTripSummary(trip: Pick<Trip, 'routes'> | null | undefined): TripSummary {
  const routes = trip?.routes || []
  const first = routes[0]
  const last = routes[routes.length - 1]
  const ready = getPreparationStart(first)
  const arrival = getRouteStart(last)
  const end = arrival || getRouteEnd(last)
  const totalMinutes = minutesBetween(ready, end)
  const travelMinutes = routes.slice(0, -1).reduce((sum, route) => sum + getTravelDurationMinutes(route), 0)
  const waitMinutes = routes.reduce((sum, route) => sum + getWaitMinutes(route), 0)
  const totalCost = routes.reduce((sum, route) => sum + normalizeMinutes(route.cost, 0), 0)
  const actualArrivalBufferMinutes = getActualArrivalBufferMinutes(last)
  const insights = getRouteTimingInsights(routes)
  const stops = routes
    .map((route, index) => ({ route, insight: insights[index] }))
    .filter(({ route }) => route.pointType !== 'start' && route.pointType !== 'finish')
    .map(({ route, insight }) => ({
      id: route.id,
      name: route.destination?.name || 'Точка',
      stayMinutes: normalizeMinutes(route.stayDuration, 0),
      maxStayMinutes: insight ? insight.maxStayMinutes : null,
      hasConflict: Boolean(insight?.hasConflict),
    }))

  return {
    origin: first?.destination?.name || 'Точка старта',
    destination: last?.destination?.name || 'Пункт назначения',
    startDate: ready ? toDateFields(ready).date : '',
    startTime: getPreparationTime(first),
    leaveDate: first?.dates?.endDate || first?.dates?.startDate || '',
    leaveTime: first?.dates?.endTime || first?.dates?.startTime || '',
    endDate: last?.dates?.startDate || last?.dates?.endDate || '',
    endTime: last?.dates?.startTime || last?.dates?.endTime || '',
    eventDate: last?.eventDate || '',
    eventTime: last?.eventTime || '',
    arrivalBufferMinutes: getPreEventBufferMinutes(last),
    actualArrivalBufferMinutes,
    stops,
    totalMinutes,
    travelMinutes,
    waitMinutes,
    totalCost,
    hasSchedule: Boolean(ready && end && routes.length > 1),
  }
}

export function shiftTripSchedule(routes: Route[], offsetMinutes: number, direction: CalcDirection = 'forward'): Route[] {
  const offset = Number(offsetMinutes) || 0
  if (routes.length === 0 || !offset) return routes

  const updated = routes.map((route) => ({
    ...route,
    dates: { ...route.dates },
    fixedField: [...(route.fixedField || [])],
  }))

  if (direction === 'backward') {
    const last = updated[updated.length - 1]
    if (last.eventTime) {
      const event = getEventDateTime(last)
      if (!event) return routes
      const shifted = toDateFields(addMinutes(event, offset))
      last.eventDate = shifted.date
      last.eventTime = shifted.time
    } else {
      const start = getRouteStart(last)
      if (!start) return routes
      setRouteDateTime(last, 'start', addMinutes(start, offset))
      if (last.fixedField.includes('departure')) {
        const end = getRouteEnd(last)
        if (end) setRouteDateTime(last, 'end', addMinutes(end, offset))
      }
    }
    return recalculateRoutes(updated, 'backward')
  }

  const first = updated[0]
  const start = getRouteStart(first)
  if (!start) return routes
  setRouteDateTime(first, 'start', addMinutes(start, offset))
  if (first.fixedField.includes('departure')) {
    const end = getRouteEnd(first)
    if (end) setRouteDateTime(first, 'end', addMinutes(end, offset))
  } else if (first.pointType !== 'finish') {
    setRouteDateTime(first, 'end', start)
  }
  return cascadeRecalculate(updated, 0)
}

interface LiveSegment {
  kind: 'stay' | 'transit'
  route: Route
  toRoute?: Route
  routeIndex: number
  start: Date
  end: Date
}

export function getLiveStatus(trip: Pick<Trip, 'routes'> | null | undefined, now: Date = new Date()): LiveStatus | null {
  const routes = trip?.routes || []
  if (routes.length === 0) return null

  const segments: LiveSegment[] = []
  routes.forEach((route, index) => {
    const stayStart = route.pointType === 'start' ? getPreparationStart(route) : getRouteStart(route)
    const stayEnd = getRouteEnd(route)
    if (stayStart && stayEnd) {
      segments.push({
        kind: 'stay',
        route,
        routeIndex: index,
        start: stayStart,
        end: stayEnd,
      })
    }
    const next = routes[index + 1]
    const transitStart = getRouteEnd(route)
    const transitEnd = getRouteStart(next)
    if (next && transitStart && transitEnd) {
      segments.push({
        kind: 'transit',
        route,
        toRoute: next,
        routeIndex: index,
        start: transitStart,
        end: transitEnd,
      })
    }
  })

  if (segments.length === 0) return null

  const current = segments.find((segment) => now >= segment.start && now < segment.end)
  const countdownTo = (date: Date | null): number | null => (date ? Math.max(0, differenceInMinutes(date, now)) : null)
  const formatBoundary = (date: Date | null): string => (date ? format(date, 'HH:mm') : '')

  if (!current) {
    const firstSegment = segments[0]
    if (now < firstSegment.start) {
      const leave = routes[0]?.dates?.endTime
      return {
        phase: 'preparation',
        title: 'До сборов',
        route: routes[0],
        routeIndex: 0,
        countdownMinutes: countdownTo(firstSegment.start),
        detail: `Выход в ${leave || formatBoundary(firstSegment.end)}`,
        isLate: false,
      }
    }
    const last = routes[routes.length - 1]
    const event = getEventDateTime(last)
    if (event && now < event) {
      return {
        phase: 'event',
        title: 'Событие',
        route: last,
        routeIndex: routes.length - 1,
        countdownMinutes: countdownTo(event),
        detail: `${last.destination?.name || 'Пункт назначения'} · начало в ${format(event, 'HH:mm')}`,
        isLate: false,
      }
    }
    return {
      phase: 'finished',
      title: 'Маршрут завершён',
      route: last,
      routeIndex: routes.length - 1,
      countdownMinutes: null,
      detail: last.destination?.name || 'Пункт назначения',
      isLate: false,
    }
  }

  if (current.kind === 'stay') {
    const isStart = current.route.pointType === 'start'
    return {
      phase: isStart ? 'preparation' : 'stay',
      title: isStart ? 'Идут сборы' : 'Пребывание',
      route: current.route,
      routeIndex: current.routeIndex,
      countdownMinutes: countdownTo(current.end),
      detail: `${current.route.destination?.name || 'Точка'} · выход в ${formatBoundary(current.end)}`,
      isLate: false,
    }
  }

  const toRoute = current.toRoute ?? current.route
  return {
    phase: 'transit',
    title: 'В пути',
    route: current.route,
    toRoute,
    routeIndex: current.routeIndex,
    countdownMinutes: countdownTo(current.end),
    detail: `${current.route.destination?.name || 'Точка'} → ${toRoute.destination?.name || 'Точка'} · прибытие ${formatBoundary(current.end)}`,
    isLate: false,
  }
}
