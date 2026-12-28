import { describe, expect, it } from 'vitest'
import { parseTimeInput } from './timeInput'

describe('parseTimeInput', () => {
  it.each([
    ['7 50', '07:50'],
    ['7  50', '07:50'],
    ['750', '07:50'],
    ['0750', '07:50'],
    ['7:50', '07:50'],
    ['7.50', '07:50'],
    ['7-50', '07:50'],
    ['7,50', '07:50'],
    ['7/50', '07:50'],
    ['19 5', '19:05'],
    ['7', '07:00'],
    ['23:59', '23:59'],
    ['0', '00:00'],
  ])('parses %j as %s', (input, expected) => {
    expect(parseTimeInput(input)).toBe(expected)
  })

  it.each([
    '',
    '   ',
    '24:00',
    '12:60',
    '25 10',
    '7 500',
    '007 50',
    '12345',
    'abc',
    '7 50 10',
    '7ч50',
  ])('rejects %j', (input) => {
    expect(parseTimeInput(input)).toBeNull()
  })
})
