import { describe, expect, it } from 'vitest'
import { parseIcsEvents, parseTextPoints, parseVoiceCommand } from './textImport'

describe('parseTextPoints', () => {
  it('parses lines with durations, times and plain names', () => {
    const points = parseTextPoints('Вокзал, 30 мин\nКофейня 14:30\nМузей')
    expect(points).toEqual([
      { name: 'Вокзал', stayMinutes: 30, startTime: null },
      { name: 'Кофейня', stayMinutes: 60, startTime: '14:30' },
      { name: 'Музей', stayMinutes: 60, startTime: null },
    ])
  })

  it('skips empty lines', () => {
    expect(parseTextPoints('\n\n  \n')).toEqual([])
  })
})

describe('parseIcsEvents', () => {
  it('extracts summary and time from VEVENT blocks', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART:20261226T093000',
      'SUMMARY:Вокзал',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20261226',
      'SUMMARY:Весь день',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    const events = parseIcsEvents(ics)
    expect(events).toHaveLength(2)
    expect(events[0].name).toBe('Вокзал')
    expect(events[0].startTime).toBe('09:30')
    expect(events[1].startTime).toBeNull()
  })
})

describe('parseVoiceCommand', () => {
  it('parses name and minutes', () => {
    expect(parseVoiceCommand('добавь Кофейня, 40 минут'))
      .toEqual({ name: 'Кофейня', stayMinutes: 40, startTime: null })
    expect(parseVoiceCommand('Музей'))
      .toEqual({ name: 'Музей', stayMinutes: 60, startTime: null })
    expect(parseVoiceCommand('')).toBeNull()
  })
})
