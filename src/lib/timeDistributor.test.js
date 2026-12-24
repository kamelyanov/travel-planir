import { describe, expect, it } from 'vitest'
import { buildTimeDistributor, previewStays, splitEvenly } from './timeDistributor'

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

  it('deficit lists editable stays sorted by available minutes, skips locked and endpoints', () => {
    const routes = [
      makeRoute('start', 0, { pointType: 'start' }),
      makeRoute('a', 120),
      makeRoute('b', 60),
      makeRoute('c', 90, { isLocked: true }),
      makeRoute('finish', 0, { pointType: 'finish' }),
    ]
    const plan = buildTimeDistributor(routes, 'deficit', 45)
    expect(plan).not.toBeNull()
    const ids = plan.rows.map((row) => row.routeId)
    expect(ids).toContain('a')
    expect(ids).toContain('b')
    expect(ids).not.toContain('c')
    expect(ids).not.toContain('start')
    expect(ids).not.toContain('finish')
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
