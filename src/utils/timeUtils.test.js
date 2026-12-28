import { describe, expect, it } from 'vitest'
import { createDefaultRoute, instantiateTemplate } from '../lib/tripFactory'
import {
  applyAcceptedLateness,
  applyRouteUpdates,
  calculateStayDuration,
  createDateTime,
  getActualArrivalBufferMinutes,
  getRouteFeasibility,
  getRouteTimeConflict,
  getRouteTimingInsights,
  getTimeConflicts,
  getTripSummary,
  hasEventTimeError,
  normalizeTravelDuration,
  previewRouteUpdate,
  recalculateRoutes,
  shiftTripSchedule,
  snapToSchedule,
  splitTravelDuration,
} from './timeUtils'

describe('timeUtils scheduling and cascades', () => {
  it('splits travel duration into integer legs without losing minutes', () => {
    expect(splitTravelDuration(90)).toEqual([45, 45])
    expect(splitTravelDuration(95)).toEqual([47, 48])
    expect(splitTravelDuration(1)).toEqual([0, 1])
    expect(splitTravelDuration(0)).toEqual([0, 0])
    expect(splitTravelDuration(undefined)).toEqual([0, 0])
  })

  it('calculates backward deadline route with preparation, buffer and 20-min headway', () => {
    const trip = instantiateTemplate('arrive-by', { isDemo: true })
    const summary = getTripSummary(trip)

    expect(summary.eventTime).toBe('12:00')
    expect(summary.arrivalBufferMinutes).toBe(90)
    expect(summary.startTime).toBe('10:45')
    expect(summary.leaveTime).toBe('11:05')
    expect(summary.endTime).toBe('12:00')
    expect(summary.totalMinutes).toBe(75)
    expect(summary.waitMinutes).toBe(0)
  })

  it('shifts backward schedule when the event is delayed by 35 minutes', () => {
    const trip = instantiateTemplate('arrive-by', { isDemo: true })
    const shifted = shiftTripSchedule(trip.routes, 35, 'backward')
    const summary = getTripSummary({ ...trip, routes: shifted })

    expect(summary.eventTime).toBe('12:35')
    expect(summary.startTime).toBe('11:05')
    expect(summary.leaveTime).toBe('11:25')
    expect(summary.endTime).toBe('12:35')
  })

  it('shifts forward start later and recalculates arrival across midnight', () => {
    const routes = [
      createDefaultRoute({
        pointType: 'start',
        stayDuration: 10,
        transportType: 'train',
        travelDuration: 60,
        headwayMinutes: 20,
        scheduleAnchorTime: '00:00',
        dates: { startDate: '2026-12-13', startTime: '22:40', endDate: '2026-12-13', endTime: '22:50' },
      }),
      createDefaultRoute({
        pointType: 'finish',
        dates: { startDate: '2026-12-13', startTime: '23:50', endDate: '2026-12-13', endTime: '23:50' },
      }),
    ]
    const shifted = shiftTripSchedule(routes, 30, 'forward')
    const summary = getTripSummary({ routes: shifted })

    expect(summary.startTime).toBe('23:10')
    expect(summary.leaveTime).toBe('23:20')
    expect(summary.endDate).toBe('2026-12-14')
    expect(summary.endTime).toBe('00:20')
  })

  it('returns deadline slack, maximum stay and shortfall for fixed checkpoints', () => {
    const routes = [
      createDefaultRoute({
        pointType: 'normal',
        stayDuration: 45,
        travelDuration: 60,
        dates: { startDate: '2026-12-13', startTime: '18:00', endDate: '2026-12-13', endTime: '18:45' },
      }),
      createDefaultRoute({
        pointType: 'finish',
        stayDuration: 60,
        fixedField: ['departure'],
        dates: { startDate: '2026-12-13', startTime: '19:28', endDate: '2026-12-13', endTime: '20:28' },
      }),
    ]
    const insights = getRouteTimingInsights(routes)
    expect(insights[0].hasConflict).toBe(true)
    expect(insights[0].maxStayMinutes).toBe(28)
    expect(insights[0].slackMinutes).toBe(-17)
  })

  it('detects backward start pushed into the past or before the 05:00 lower bound', () => {
    const trip = instantiateTemplate('arrive-by', { isDemo: true })
    const date = trip.routes[0].dates.startDate
    const now = new Date(`${date}T08:30:00`)

    const beforeConflict = getRouteFeasibility(trip.routes, { direction: 'backward', now })
    expect(beforeConflict.hasConflict).toBe(false)

    const lateNow = getRouteFeasibility(trip.routes, { direction: 'backward', now: new Date(`${date}T12:05:00`) })
    expect(lateNow.hasConflict).toBe(true)
    expect(lateNow.reason).toBe('past')
    expect(lateNow.shortfallMinutes).toBe(60)
    expect(lateNow.conflictingRouteIndex).toBe(0)

    const earlyRoutes = trip.routes.map((route, index) => index === 0
      ? { ...route, dates: { ...route.dates, startTime: '04:20' } }
      : route
    )
    const early = getRouteFeasibility(earlyRoutes, { direction: 'backward', now: new Date(`${date}T00:30:00`) })
    expect(early.hasConflict).toBe(true)
    expect(early.reason).toBe('lower-bound')
    expect(early.shortfallMinutes).toBe(40)
  })

  it('requires an event time in backward mode instead of silently falling back', () => {
    const trip = instantiateTemplate('arrive-by', { isDemo: true })
    const missingEvent = trip.routes.map((route, index) => index === trip.routes.length - 1
      ? { ...route, eventTime: '' }
      : route
    )
    expect(hasEventTimeError(trip.routes, 'backward')).toBe(false)
    expect(hasEventTimeError(missingEvent, 'backward')).toBe(true)
    expect(hasEventTimeError(missingEvent, 'forward')).toBe(false)
  })

  it('snaps times to schedule anchors in both directions and migrates legacy durations', () => {    const route = { headwayMinutes: 15, scheduleAnchorTime: '05:05' }
    const base = createDateTime('2026-12-13', '10:10')
    expect(snapToSchedule(route, base, 'forward').getHours()).toBe(10)
    expect(snapToSchedule(route, base, 'forward').getMinutes()).toBe(20)
    expect(snapToSchedule(route, base, 'backward').getMinutes()).toBe(5)
    expect(normalizeTravelDuration({ hours: 1, minutes: 30 })).toBe(90)
    expect(normalizeTravelDuration(0)).toBe(0)
  })
})

import { getLiveStatus } from './timeUtils'

describe('getLiveStatus', () => {
  const trip = instantiateTemplate('arrive-by', { isDemo: true })
  // Demo timing: preparation 10:45, leave 11:05, arrive 12:00, event 12:00 — on the trip's own date.
  const tripDate = trip.routes[0].dates.startDate
  const at = (time) => new Date(`${tripDate}T${time}:00`)

  it('returns null for a trip without routes', () => {
    expect(getLiveStatus({ routes: [] }, at('08:00'))).toBeNull()
    expect(getLiveStatus(null, at('08:00'))).toBeNull()
  })

  it('reports preparation before leaving home', () => {
    const status = getLiveStatus(trip, at('10:50'))
    expect(status.phase).toBe('preparation')
    expect(status.title).toBe('Идут сборы')
    expect(status.countdownMinutes).toBe(15)
    expect(status.routeIndex).toBe(0)
  })

  it('reports upcoming preparation without saying it has started', () => {
    const status = getLiveStatus(trip, at('09:00'))
    expect(status.phase).toBe('preparation')
    expect(status.title).toBe('До сборов')
    expect(status.countdownMinutes).toBe(105)
  })

  it('reports transit between points', () => {
    const status = getLiveStatus(trip, at('11:25'))
    expect(status.phase).toBe('transit')
    expect(status.countdownMinutes).toBe(35)
  })

  it('reports event countdown after arrival at the finish point', () => {
    const earlyTrip = {
      ...trip,
      routes: trip.routes.map((route, index) => index === trip.routes.length - 1
        ? { ...route, dates: { ...route.dates, startTime: '11:00', endTime: '11:00' } }
        : route
      ),
    }
    const status = getLiveStatus(earlyTrip, at('11:30'))
    expect(status.phase).toBe('event')
    expect(status.countdownMinutes).toBe(30)
  })

  it('reports finished after the event', () => {
    const status = getLiveStatus(trip, at('13:00'))
    expect(status.phase).toBe('finished')
    expect(status.countdownMinutes).toBeNull()
  })
})

describe('free time before an event', () => {
  it('offers a coffee-before-event template with a per-stop answer', () => {
    const trip = instantiateTemplate('free-time')
    const summary = getTripSummary(trip)

    expect(summary.eventTime).toBe('19:00')
    expect(summary.startTime).toBe('17:10')
    expect(summary.leaveTime).toBe('17:20')
    expect(summary.endTime).toBe('19:00')
    expect(summary.actualArrivalBufferMinutes).toBe(0)
    expect(summary.stops).toHaveLength(1)
    expect(summary.stops[0]).toMatchObject({ name: 'Остановка', stayMinutes: 60, maxStayMinutes: 60, hasConflict: false })
  })

  it('keeps schedule wait on the outgoing route and reports the actual event buffer', () => {
    const routes = recalculateRoutes([
      createDefaultRoute({
        destination: { name: 'Дом' },
        pointType: 'start',
        stayDuration: 0,
        travelDuration: 15,
      }),
      createDefaultRoute({
        destination: { name: 'Кофейня' },
        pointType: 'normal',
        stayDuration: 60,
        travelDuration: 25,
        headwayMinutes: 20,
      }),
      createDefaultRoute({
        destination: { name: 'Стадион' },
        pointType: 'finish',
        eventDate: '2026-12-16',
        eventTime: '19:00',
        preEventBufferMinutes: 30,
      }),
    ], 'backward')
    const summary = getTripSummary({ routes })

    expect(routes[1].dates.endTime).toBe('18:20')
    expect(summary.endTime).toBe('18:45')
    expect(summary.actualArrivalBufferMinutes).toBe(15)
    expect(summary.waitMinutes).toBe(0)
    expect(routes[1].waitMinutes).toBe(0)
    expect(routes[2].waitMinutes).toBe(0)
  })

  it('reports a negative actual buffer when arrival is later than the event', () => {
    const trip = instantiateTemplate('free-time')
    const lateRoutes = trip.routes.map((route, index) => index === trip.routes.length - 1
      ? { ...route, dates: { ...route.dates, startTime: '19:10' } }
      : route
    )
    expect(getTripSummary({ ...trip, routes: lateRoutes }).actualArrivalBufferMinutes).toBe(-10)
  })

  it('accepts finish lateness while preserving event time and the negative actual buffer', () => {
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
    expect(getTimeConflicts(routes).length).toBeGreaterThan(0)

    const accepted = applyAcceptedLateness(routes, 'forward')
    const finish = accepted[accepted.length - 1]

    expect(finish.eventTime).toBe('12:50')
    expect(finish.acceptedLatenessMinutes).toBe(10)
    expect(finish.dates.startTime).toBe('13:00')
    expect(getActualArrivalBufferMinutes(finish)).toBe(-10)
    expect(getTripSummary({ routes: accepted }).actualArrivalBufferMinutes).toBe(-10)
    expect(getTimeConflicts(accepted)).toEqual([])
    expect(getRouteFeasibility(accepted, { direction: 'forward' }).hasConflict).toBe(false)
  })

  it('keeps a signed 45-minute deficit when pinned departure precedes a stop stay', () => {
    const date = '2026-12-16'
    const routes = recalculateRoutes([
      createDefaultRoute({ destination: { name: 'Старт' }, pointType: 'start', stayDuration: 15, travelDuration: 10 }),
      createDefaultRoute({ destination: { name: 'Точка' }, stayDuration: 30, travelDuration: 60 }),
      createDefaultRoute({ destination: { name: 'Пересадка' }, stayDuration: 90, travelDuration: 25 }),
      createDefaultRoute({ destination: { name: 'Событие' }, pointType: 'finish', fixedField: ['arrival'], eventDate: date, eventTime: '10:30', preEventBufferMinutes: 5 }),
    ], 'backward')
    expect(routes[0].dates.startTime).toBe('06:55')
    expect(routes[1].dates.startTime).toBe('07:05')
    expect(calculateStayDuration(date, '07:05', date, '06:20')).toBe(-45)

    const pinned = routes.map((route, index) => index === 1
      ? { ...route, isLocked: true, fixedField: ['departure'] }
      : route
    )
    const updated = previewRouteUpdate(pinned, 1, {
      dates: { ...pinned[1].dates, endTime: '06:20' },
    }, 'backward')

    expect(updated[1].stayDuration).toBe(0)
    expect(updated[1].dates.startTime).toBe('07:05')
    expect(getRouteTimeConflict(updated, 1)).toMatchObject({ field: 'departure', deficitMinutes: 45 })
    expect(getRouteFeasibility(updated, { direction: 'backward', now: new Date(`${date}T00:00:00`) })).toMatchObject({
      shortfallMinutes: 45,
      conflictingRouteIndex: 1,
      reason: 'pinned-time',
    })
  })

  it('keeps a pinned departure when the stay duration is reduced', () => {
    const route = createDefaultRoute({
      pointType: 'start',
      stayDuration: 10,
      fixedField: ['departure'],
      dates: { startDate: '2026-12-16', startTime: '16:50', endDate: '2026-12-16', endTime: '17:00' },
    })
    const updated = applyRouteUpdates(route, { stayDuration: 0 })

    expect(updated.dates.endTime).toBe('17:00')
    expect(updated.dates.startTime).toBe('16:50')
    expect(updated.stayDuration).toBe(0)
  })
})

describe('formatTransferTimes', () => {
  it('shows full transfer with dates from the owning routes', async () => {
    const { formatTransferTimes } = await import('./timeUtils')
    const makeRoute = (startDate, startTime, endDate, endTime) => ({
      dates: { startDate, startTime, endDate, endTime },
    })
    const from = makeRoute('2026-12-27', '08:00', '2026-12-27', '09:54')
    const to = makeRoute('2026-12-27', '12:15', '2026-12-27', '13:00')

    expect(formatTransferTimes(from, to)).toBe('27 дек, 09:54 → 12:15')
  })

  it('repeats the date when the transfer crosses midnight', async () => {
    const { formatTransferTimes } = await import('./timeUtils')
    const makeRoute = (startDate, startTime, endDate, endTime) => ({
      dates: { startDate, startTime, endDate, endTime },
    })
    const from = makeRoute('2026-12-27', '22:30', '2026-12-27', '23:10')
    const to = makeRoute('2026-12-28', '01:40', '2026-12-28', '02:00')

    expect(formatTransferTimes(from, to)).toBe('27 дек, 23:10 → 28 дек, 01:40')
  })

  it('falls back to bare time when the date is missing', async () => {
    const { formatTransferTimes } = await import('./timeUtils')
    const makeRoute = (startDate, startTime, endDate, endTime) => ({
      dates: { startDate, startTime, endDate, endTime },
    })
    const from = makeRoute('', '', '', '09:54')
    const to = makeRoute('', '12:15', '', '')

    expect(formatTransferTimes(from, to)).toBe('09:54 → 12:15')
  })
})
