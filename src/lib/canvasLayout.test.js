import { describe, expect, it } from 'vitest'
import { COLUMN_GAP, getDefaultPosition, resolveRoutePositions, snapPosition } from './canvasLayout'

describe('canvasLayout', () => {
  const routes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('prefers persisted layout positions and offsets unplaced nodes to the right', () => {
    const layout = { a: { x: 120, y: 48 }, c: { x: 900, y: 300 } }
    const positions = resolveRoutePositions(routes, layout, { b: { x: 600, y: 72 } })

    expect(positions.a).toEqual({ x: 120, y: 48 })
    expect(positions.b).toEqual({ x: 600, y: 72 })
    expect(positions.c).toEqual({ x: 900, y: 300 })
  })

  it('builds a deterministic left-to-right fallback when nothing is placed', () => {
    const positions = resolveRoutePositions(routes, undefined, {})
    const first = getDefaultPosition(0)

    expect(positions.a).toEqual(first)
    expect(positions.b.x).toBe(first.x + COLUMN_GAP)
    expect(positions.c.x).toBe(first.x + COLUMN_GAP * 2)
  })

  it('snaps drag positions to the 24px grid', () => {
    expect(snapPosition({ x: 109, y: 37 })).toEqual({ x: 120, y: 48 })
    expect(snapPosition({ x: 95, y: 300 })).toEqual({ x: 96, y: 312 })
  })
})
