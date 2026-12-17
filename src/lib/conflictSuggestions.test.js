import { describe, expect, it } from 'vitest'
import { createDefaultRoute } from '../lib/tripFactory'
import { getRouteTimingInsights } from '../utils/timeUtils'
import { getConflictSuggestions } from './conflictSuggestions'

describe('getConflictSuggestions', () => {
  it('suggests trimming the longest conflicting stay instead of the start point', () => {
    const routes = [
      createDefaultRoute({
        destination: { name: 'Дом' },
        pointType: 'start',
        stayDuration: 10,
        fixedField: ['departure'],
        travelDuration: 15,
        dates: { startDate: '2026-12-16', startTime: '16:50', endDate: '2026-12-16', endTime: '17:00' },
      }),
      createDefaultRoute({
        destination: { name: 'Кофейня' },
        pointType: 'normal',
        stayDuration: 60,
        travelDuration: 25,
        dates: { startDate: '2026-12-16', startTime: '17:15', endDate: '2026-12-16', endTime: '18:15' },
      }),
      createDefaultRoute({
        destination: { name: 'Стадион' },
        pointType: 'finish',
        eventDate: '2026-12-16',
        eventTime: '18:30',
        preEventBufferMinutes: 30,
        dates: { startDate: '2026-12-16', startTime: '18:40', endDate: '2026-12-16', endTime: '18:40' },
      }),
    ]
    const suggestions = getConflictSuggestions(routes, getRouteTimingInsights(routes), 'backward')

    expect(suggestions.shortfallMinutes).toBe(10)
    expect(suggestions.conflictRouteName).toBe('Кофейня')
    expect(suggestions.stayFix).toMatchObject({ routeName: 'Кофейня', newStayMinutes: 50, fullyResolves: true })
    expect(suggestions.anchorShiftMinutes).toBe(10)
  })

  it('caps partial fixes at the available stay and offers nothing for pinned start prep', () => {
    const route = createDefaultRoute({ destination: { name: 'Точка' }, stayDuration: 30 })
    const partial = getConflictSuggestions([route], [{ hasConflict: true, slackMinutes: -100 }], 'backward')
    expect(partial.stayFix).toMatchObject({ reductionMinutes: 30, newStayMinutes: 0, fullyResolves: false })

    const start = createDefaultRoute({
      pointType: 'start',
      stayDuration: 0,
      fixedField: ['departure'],
      dates: { startDate: '2026-12-16', startTime: '06:35', endDate: '2026-12-16', endTime: '05:50' },
    })
    expect(getConflictSuggestions([start], [null], 'backward')).toMatchObject({ shortfallMinutes: 45, stayFix: null })
  })
})
