import { describe, expect, it } from 'vitest'
import { COLUMN_GAP, MOBILE_LONG_PRESS_CANCEL_DISTANCE, MOBILE_LONG_PRESS_MS, NODE_HEIGHT, findDropInsertion, getDefaultPosition, getMobileDragPosition, resolveMobileRoutePositions, resolveRoutePositions, snapPosition } from './canvasLayout'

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

  it('finds a main Bezier leg near the dragged card center', () => {
    const positions = { a: { x: 0, y: 0 }, b: { x: COLUMN_GAP, y: 0 }, c: { x: 0, y: 500 } }
    const edges = [{ id: 'a->b', source: 'a', target: 'b' }]

    expect(findDropInsertion('c', { x: 348, y: 106 }, edges, positions)).toEqual({
      edgeId: 'a->b',
      sourceId: 'a',
      targetId: 'b',
      distance: 0,
    })
    expect(findDropInsertion('c', { x: 376, y: 300 }, edges, positions)).toBeNull()
    expect(findDropInsertion('a', { x: 348, y: 106 }, edges, positions)).toBeNull()
  })

  it('lays out mobile cards vertically and detects a vertical leg', () => {
    const positions = resolveMobileRoutePositions(routes)
    expect(positions.a.x).toBe(16)
    expect(positions.b.y).toBeGreaterThan(positions.a.y + NODE_HEIGHT)
    expect(positions.c.y).toBeGreaterThan(positions.b.y + NODE_HEIGHT)

    const edges = [{ id: 'a->b', source: 'a', target: 'b' }]
    const center = { x: 180, y: (positions.a.y + NODE_HEIGHT + positions.b.y) / 2 }
    expect(findDropInsertion('c', center, edges, positions, 64, true, 328)).toMatchObject({
      edgeId: 'a->b',
      sourceId: 'a',
      targetId: 'b',
    })
  })

  it('keeps mobile long-press drag movement aligned with the shared gesture contract', () => {
    expect(MOBILE_LONG_PRESS_MS).toBe(380)
    expect(MOBILE_LONG_PRESS_CANCEL_DISTANCE).toBe(9)
    expect(getMobileDragPosition({ x: 16, y: 96 }, 48, -24, 1.5)).toEqual({ x: 48, y: 80 })
  })
})
