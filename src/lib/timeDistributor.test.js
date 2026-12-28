import { describe, expect, it } from 'vitest'
import { buildTimeDistributor, getScheduleDeficitMinutes, previewStays, splitEvenly } from './timeDistributor'
import { createDefaultRoute } from './tripFactory'
import { getTimeConflicts, getTripSummary, recalculateRoutes } from '../utils/timeUtils'

const DATE = '2026-12-28'

function createConflictRoutes({ aStay = 60, eventTime = '12:50' } = {}) {
  const route = (id, stayDuration, extra = {}) => createDefaultRoute({
    id,
    stayDuration,
    travelDuration: 20,
    dates: { startDate: DATE, endDate: DATE, startTime: '00:00', endTime: '00:00' },
    ...extra,
  })
  return recalculateRoutes([
    route('start', 0, {
      pointType: 'start',
      dates: { startDate: DATE, endDate: DATE, startTime: '10:00', endTime: '10:00' },
    }),
    route('a', aStay),
    route('source', 60),
    route('finish', 45, {
      pointType: 'finish',
      travelDuration: 0,
      eventDate: DATE,
      eventTime,
    }),
  ], 'forward')
}

function makeRoute(id, stayDuration, extra = {}) {
  return {
    id,
    destination: { name: id, address: '' },
    dates: { startDate: '2026-12-26', endDate: '2026-12-26', startTime: '10:00', endTime: '11:00' },
    travelDuration: 30,
    headwayMinutes: 0,
    scheduleAnchorTime: '08:00',
    waitMinutes: 0,
    preEventBufferMinutes: 0,
    eventDate: '',
    eventTime: '',
    stayDuration,
    cost: 0,
    notes: '',
    details: '',
    status: '',
    priority: '',
    pointType: 'normal',
    isFixedTime: false,
    fixedField: [],
    isLocked: false,
    isNew: false,
    colorTheme: 'white',
    transportType: 'car',
    creationOrder: 0,
    ...extra,
  }
}

describe('buildTimeDistributor', () => {
  it('returns null for zero target', () => {
    expect(buildTimeDistributor([makeRoute('a', 60)], 'deficit', 0)).toBeNull()
  })

  it('deficit lists editable stays sorted by available minutes, skips locked, overnight and endpoints', () => {
    const routes = [
      makeRoute('start', 0, { pointType: 'start' }),
      makeRoute('a', 120),
      makeRoute('b', 60),
      makeRoute('c', 90, { isLocked: true }),
      makeRoute('overnight', 120, { isOvernight: true }),
      makeRoute('finish', 0, { pointType: 'finish' }),
    ]
    const plan = buildTimeDistributor(routes, 'deficit', 45)
    expect(plan).not.toBeNull()
    const ids = plan.rows.map((row) => row.routeId)
    expect(ids).toContain('a')
    expect(ids).toContain('b')
    expect(ids).not.toContain('c')
    expect(ids).not.toContain('overnight')
    expect(ids).not.toContain('start')
    expect(ids).not.toContain('finish')
  })

  it('deficit can exclude the source route without changing other donors', () => {
    const routes = [
      makeRoute('a', 120),
      makeRoute('source', 120),
    ]
    const plan = buildTimeDistributor(routes, 'deficit', 45, { excludeRouteIds: ['source'] })
    expect(plan.rows.map((row) => row.routeId)).toEqual(['a'])
    expect(plan.rows[0].availableMinutes).toBe(100)
  })

  it('direction-aware deficit plan excludes the source and meets the deadline with sufficient reserve', () => {
    const routes = createConflictRoutes()
    const source = routes.find((route) => route.id === 'source')
    const start = routes.find((route) => route.id === 'start')
    const finish = routes.find((route) => route.id === 'finish')
    const deficit = getScheduleDeficitMinutes(routes)
    expect(deficit).toBe(10)

    const plan = buildTimeDistributor(routes, 'deficit', deficit, {
      excludeRouteIds: [source.id],
      direction: 'forward',
    })
    expect(plan.rows.map((row) => row.routeId)).toEqual(['a'])
    expect(plan.rows[0].availableMinutes).toBe(10)

    const preview = previewStays(plan, splitEvenly(plan.rows, deficit))
    const nextRoutes = routes.map((route) => {
      const row = preview.find((item) => item.routeId === route.id)
      return row ? { ...route, stayDuration: row.to } : route
    })
    const recalculated = recalculateRoutes(nextRoutes, 'forward')
    const summary = getTripSummary({ routes: recalculated })

    expect(recalculated.find((route) => route.id === 'a').stayDuration).toBe(50)
    expect(recalculated.find((route) => route.id === 'source').stayDuration).toBe(60)
    expect(recalculated.find((route) => route.id === 'start').stayDuration).toBe(start.stayDuration)
    expect(recalculated.find((route) => route.id === 'finish').stayDuration).toBe(finish.stayDuration)
    expect(summary.endTime).toBe('12:50')
    expect(summary.actualArrivalBufferMinutes).toBe(0)
    expect(getScheduleDeficitMinutes(recalculated)).toBe(0)
    expect(getTimeConflicts(recalculated)).toEqual([])
  })

  it('direction-aware deficit plan keeps the visible remainder when the reserve is insufficient', () => {
    const routes = createConflictRoutes({ aStay: 35, eventTime: '12:25' })
    const source = routes.find((route) => route.id === 'source')
    const deficit = getScheduleDeficitMinutes(routes)
    expect(deficit).toBe(10)

    const plan = buildTimeDistributor(routes, 'deficit', deficit, {
      excludeRouteIds: [source.id],
      direction: 'forward',
    })
    expect(plan.rows.map((row) => row.routeId)).toEqual(['a'])
    expect(plan.rows[0].availableMinutes).toBe(5)

    const preview = previewStays(plan, splitEvenly(plan.rows, deficit))
    const nextRoutes = routes.map((route) => {
      const row = preview.find((item) => item.routeId === route.id)
      return row ? { ...route, stayDuration: row.to } : route
    })
    const recalculated = recalculateRoutes(nextRoutes, 'forward')

    expect(recalculated.find((route) => route.id === 'a').stayDuration).toBe(30)
    expect(recalculated.find((route) => route.id === 'source').stayDuration).toBe(60)
    expect(getScheduleDeficitMinutes(recalculated)).toBe(5)
    expect(getTripSummary({ routes: recalculated }).actualArrivalBufferMinutes).toBe(-5)
  })

  it('surplus allows growing stays and offers shift-later', () => {
    const routes = [
      makeRoute('a', 60),
      makeRoute('finish', 0, { pointType: 'finish', eventTime: '20:00' }),
    ]
    const plan = buildTimeDistributor(routes, 'surplus', 45)
    expect(plan).not.toBeNull()
    expect(plan.canShiftLater).toBe(true)
    expect(plan.rows[0].availableMinutes).toBeGreaterThan(0)
  })
})

describe('splitEvenly', () => {
  it('splits respecting caps', () => {
    const rows = [
      { routeId: 'a', routeName: 'a', currentMinutes: 120, availableMinutes: 40, locked: false, kind: 'stay' },
      { routeId: 'b', routeName: 'b', currentMinutes: 60, availableMinutes: 10, locked: false, kind: 'stay' },
    ]
    const allocations = splitEvenly(rows, 50)
    expect(allocations.a + allocations.b).toBe(50)
    expect(allocations.b).toBeLessThanOrEqual(10)
  })

  it('never exceeds total available', () => {
    const rows = [
      { routeId: 'a', routeName: 'a', currentMinutes: 30, availableMinutes: 10, locked: false, kind: 'stay' },
    ]
    expect(splitEvenly(rows, 100).a).toBe(10)
  })
})

describe('previewStays', () => {
  it('shows from/to stays and clamps to floor for deficit', () => {
    const routes = [makeRoute('a', 25), makeRoute('b', 120)]
    const plan = buildTimeDistributor(routes, 'deficit', 30)
    const preview = previewStays(plan, { a: 20, b: 10 })
    const a = preview.find((row) => row.routeId === 'a')
    const b = preview.find((row) => row.routeId === 'b')
    expect(a.to).toBe(20)
    expect(b.from).toBe(120)
    expect(b.to).toBe(110)
  })
})
