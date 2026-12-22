import { describe, expect, it } from 'vitest'
import { detachRouteFromChain, insertDetachedRoute } from './routeLinks'

function makeRoute(id, pointType, overrides = {}) {
  return {
    id,
    pointType,
    destination: { name: id, address: '' },
    dates: { startDate: '2026-12-22', endDate: '2026-12-22', startTime: '09:00', endTime: '09:30' },
    stayDuration: 30,
    fixedField: [],
    colorTheme: pointType === 'normal' ? 'blue' : 'gray',
    eventDate: '',
    eventTime: '',
    ...overrides,
  }
}

describe('routeLinks', () => {
  it('detaches a middle point, closes the chain and preserves the next stop stay', () => {
    const routes = [
      makeRoute('start', 'start', { stayDuration: 15 }),
      makeRoute('stop', 'normal'),
      makeRoute('next-stop', 'normal', { stayDuration: 45 }),
      makeRoute('event', 'finish', { stayDuration: 0, fixedField: ['arrival'] }),
    ]

    const result = detachRouteFromChain(routes, 'stop')

    expect(result.detachedRoute.id).toBe('stop')
    expect(result.routes.map((route) => route.id)).toEqual(['start', 'next-stop', 'event'])
    expect(result.routes.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
    expect(result.routes[1].stayDuration).toBe(45)
  })

  it('preserves a stop duration when detaching before it turns the stop into the finish', () => {
    const routes = [
      makeRoute('start', 'start'),
      makeRoute('stop', 'normal'),
      makeRoute('next-stop', 'normal', { stayDuration: 45, colorTheme: 'green' }),
    ]

    const result = detachRouteFromChain(routes, 'stop')
    const closedFinish = result.routes[1]

    expect(closedFinish.pointType).toBe('finish')
    expect(closedFinish.stayDuration).toBe(45)

    const restored = insertDetachedRoute(result.routes, result.detachedRoute, 1)
    expect(restored.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
    expect(restored[2].stayDuration).toBe(45)
  })

  it('does not detach the start point and normalizes roles on insertion at the ends', () => {
    const routes = [makeRoute('start', 'start'), makeRoute('finish', 'finish')]
    expect(detachRouteFromChain(routes, 'start')).toBeNull()

    const detached = makeRoute('detached', 'normal', { stayDuration: 40 })
    const appended = insertDetachedRoute(routes, detached, 2)
    expect(appended.map((route) => route.id)).toEqual(['start', 'finish', 'detached'])
    expect(appended.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
    expect(appended[2].stayDuration).toBe(0)

    const prepended = insertDetachedRoute(routes, detached, 0)
    expect(prepended.map((route) => route.id)).toEqual(['detached', 'start', 'finish'])
    expect(prepended.map((route) => route.pointType)).toEqual(['start', 'normal', 'finish'])
  })
})
