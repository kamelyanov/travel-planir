import { describe, expect, it } from 'vitest'
import { TRIP_TEMPLATES } from '../data/tripTemplates'
import { getRouteTimingInsights, getTripSummary } from '../utils/timeUtils'
import { cloneTrip, createDefaultRoute, instantiateTemplate } from './tripFactory'
import { buildTripIcs, buildTripText } from './exportUtils'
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
    const original = instantiateTemplate('airport-arrival')
    const copy = cloneTrip(original)
    expect(copy.id).not.toBe(original.id)
    expect(copy.title).toContain('(копия)')
    expect(copy.routes.map((r) => r.id)).not.toEqual(original.routes.map((r) => r.id))
    expect(getTripSummary(copy).leaveTime).toBe(getTripSummary(original).leaveTime)
  })
})

describe('exportUtils calendar and text summary', () => {
  const trip = instantiateTemplate('airport-departure', { isDemo: true })
  trip.routes[0].cost = 450
  trip.routes[1].cost = 250

  it('generates ICS with preparation and departure alarms', () => {
    const ics = buildTripIcs(trip)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('SUMMARY:Сборы: Дом')
    expect(ics).toContain('TRIGGER:-PT15M')
    expect(ics).toContain('TRIGGER:-PT10M')
    expect(ics).toContain('SUMMARY:Событие: Аэропорт')
  })

  it('builds a shareable text summary with budget and legs', () => {
    const text = buildTripText(trip)
    expect(text).toContain('Выход / отправление: 09:25')
    expect(text).toContain('Прибытие: 10:30')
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
