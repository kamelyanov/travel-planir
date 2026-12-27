import { describe, expect, it } from 'vitest'
import { TRIP_TEMPLATES } from '../data/tripTemplates'
import { getRouteTimingInsights, getTripSummary } from '../utils/timeUtils'
import { cloneTrip, createDefaultRoute, createDemoTrip, instantiateTemplate } from './tripFactory'
import { buildTripIcs, buildTripPrintHtml, buildTripText } from './exportUtils'
import { getConflictSuggestions } from './conflictSuggestions'

describe('tripFactory templates and duplication', () => {
  it.each(TRIP_TEMPLATES.map((t) => [t.id]))('builds a valid scheduled route from template %s', (templateId) => {
    const trip = instantiateTemplate(templateId)
    const summary = getTripSummary(trip)
    expect(trip.routes.length).toBeGreaterThanOrEqual(2)
    expect(summary.hasSchedule).toBe(true)
    expect(summary.startTime).toMatch(/^\d{2}:\d{2}$/)
    expect(summary.endTime).toMatch(/^\d{2}:\d{2}$/)
  })

  it('duplicates a trip with new ids and keeps calculated schedule', () => {
    const original = instantiateTemplate('depart-at')
    const copy = cloneTrip(original)
    expect(copy.id).not.toBe(original.id)
    expect(copy.title).toContain('(копия)')
    expect(copy.routes.map((r) => r.id)).not.toEqual(original.routes.map((r) => r.id))
    expect(getTripSummary(copy).leaveTime).toBe(getTripSummary(original).leaveTime)
  })
})

describe('demo trip and printable summary', () => {
  it('builds a conflict-free showcase demo trip covering all mechanics', () => {
    const trip = createDemoTrip()
    const summary = getTripSummary(trip)

    expect(trip.isDemo).toBe(true)
    expect(trip.routes).toHaveLength(4)
    expect(summary.hasSchedule).toBe(true)
    expect(summary.totalCost).toBeGreaterThan(0)
    expect(summary.waitMinutes).toBeGreaterThan(0)
    expect(summary.eventTime).toBe('19:00')
    expect(trip.routes.some((route) => route.notes)).toBe(true)
    expect(trip.routes.some((route) => route.details)).toBe(true)
    expect(trip.routes.some((route, index) => index < trip.routes.length - 1 && route.headwayMinutes > 0)).toBe(true)
    expect(trip.checklist.length).toBeGreaterThan(0)
    expect(trip.checklist.some((item) => item.done)).toBe(true)

    const lockedIndex = trip.routes.findIndex((route) => route.isLocked)
    expect(lockedIndex).toBeGreaterThanOrEqual(0)
    expect(trip.routes[lockedIndex].fixedField).toEqual(expect.arrayContaining(['arrival', 'departure']))

    expect(getRouteTimingInsights(trip.routes).some((insight) => insight.hasConflict)).toBe(false)
  })

  it('builds a standalone printable summary with points, legs, notes and checklist', () => {
    const trip = createDemoTrip()
    const html = buildTripPrintHtml(trip)

    expect(html).toContain('<!doctype html>')
    expect(html).toContain('Демо: вечер в городе')
    expect(html).toContain('Маршрут по точкам')
    expect(html).toContain('Кофейня')
    expect(html).toContain('Пешком')
    expect(html).toContain('Столик у окна')
    expect(html).toContain('Чек-лист перед выходом')
    expect(html).toContain('Бюджет')
    expect(html).toContain('время закреплено')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('undefined')
    expect(html).not.toContain('NaN')
  })
})

describe('exportUtils calendar and text summary', () => {
  const trip = instantiateTemplate('arrive-by', { isDemo: true })
  trip.routes[0].cost = 450
  trip.routes[1].cost = 250

  it('generates ICS with preparation and departure alarms', () => {
    const ics = buildTripIcs(trip)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('SUMMARY:Сборы: Старт')
    expect(ics).toContain('TRIGGER:-PT15M')
    expect(ics).toContain('TRIGGER:-PT10M')
    expect(ics).toContain('SUMMARY:Событие: Место события')
  })

  it('builds a shareable text summary with budget and legs', () => {
    const text = buildTripText(trip)
    expect(text).toContain('Выход / отправление: 11:05')
    expect(text).toContain('Прибытие: 12:00')
    expect(text).toContain('Бюджет: 700 ₽')
    expect(text).toContain('🚆 Поезд 40 мин')
  })
})

describe('conflictSuggestions', () => {
  it('suggests trimming the longest stay or shifting the deadline', () => {
    const routes = [
      createDefaultRoute({
        pointType: 'normal',
        destination: { name: 'Ресторан', address: '' },
        stayDuration: 45,
        travelDuration: 60,
        dates: { startDate: '2026-12-13', startTime: '18:00', endDate: '2026-12-13', endTime: '18:45' },
      }),
      createDefaultRoute({
        pointType: 'finish',
        destination: { name: 'Вокзал', address: '' },
        stayDuration: 60,
        fixedField: ['departure'],
        dates: { startDate: '2026-12-13', startTime: '19:28', endDate: '2026-12-13', endTime: '20:28' },
      }),
    ]
    const suggestions = getConflictSuggestions(routes, getRouteTimingInsights(routes), 'forward')
    expect(suggestions.shortfallMinutes).toBe(17)
    expect(suggestions.stayFix.newStayMinutes).toBe(28)
    expect(suggestions.stayFix.fullyResolves).toBe(true)
    expect(suggestions.anchorShiftMinutes).toBe(-17)
  })
})

describe('demo trip per-route checklist', () => {
  it('carries checklist items through demo creation and recalculation', async () => {
    const { createDemoTrip } = await import('./tripFactory')
    const trip = createDemoTrip()
    const withChecklist = trip.routes.filter((route) => route.checklist?.length)

    expect(withChecklist.length).toBeGreaterThan(0)
    expect(withChecklist[0].checklist[0]).toMatchObject({ label: expect.any(String), done: expect.any(Boolean) })
  })
})
