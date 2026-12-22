import type { CanvasPosition, Route } from '../types'

export const NODE_WIDTH = 328
export const NODE_HEIGHT = 212
export const SNAP_GRID: [number, number] = [24, 24]
export const COLUMN_GAP = 424

/** Deterministic zig-zag layout: readable left-to-right flow with room for Bezier curves. */
export function getDefaultPosition(index: number): CanvasPosition {
  const wave = [0, -76, 56, -32, 72, -64][index % 6]
  return { x: 96 + index * COLUMN_GAP, y: 300 + wave }
}

/**
 * Prefers persisted drag positions; unplaced nodes are appended to the right of the previous node
 * so freshly added checkpoints never stack on top of existing ones.
 */
export function resolveRoutePositions(
  routes: Route[],
  layout: Record<string, CanvasPosition> | undefined,
  live: Record<string, CanvasPosition>
): Record<string, CanvasPosition> {
  const positions: Record<string, CanvasPosition> = {}
  routes.forEach((route, index) => {
    const stored = live[route.id] || layout?.[route.id]
    if (stored) {
      positions[route.id] = stored
      return
    }
    if (index === 0) {
      positions[route.id] = getDefaultPosition(0)
      return
    }
    const previous = positions[routes[index - 1].id]
    const fallback = getDefaultPosition(index)
    positions[route.id] = previous
      ? { x: previous.x + COLUMN_GAP, y: fallback.y }
      : fallback
  })
  return positions
}

/**
 * Alternative branches are laid out in rows below the main route, starting one column
 * to the right of their fork checkpoint.
 */
export function resolveAlternativePositions(
  routes: Route[],
  layout: Record<string, CanvasPosition> | undefined,
  live: Record<string, CanvasPosition>,
  forkPosition: CanvasPosition,
  rowIndex: number
): Record<string, CanvasPosition> {
  const positions: Record<string, CanvasPosition> = {}
  const rowY = forkPosition.y + NODE_HEIGHT + 144 + rowIndex * (NODE_HEIGHT + 96)
  routes.forEach((route, index) => {
    const stored = live[route.id] || layout?.[route.id]
    if (stored) {
      positions[route.id] = stored
      return
    }
    if (index === 0) {
      positions[route.id] = { x: forkPosition.x + COLUMN_GAP, y: rowY }
      return
    }
    const previous = positions[routes[index - 1].id]
    positions[route.id] = previous
      ? { x: previous.x + COLUMN_GAP, y: rowY }
      : { x: forkPosition.x + COLUMN_GAP * (index + 1), y: rowY }
  })
  return positions
}

/**
 * Loose cards keep their dragged position when they have one; otherwise they wait in a row
 * below the main route so they are visibly outside the chain.
 */
export function resolveDetachedPositions(
  routes: Route[],
  layout: Record<string, CanvasPosition> | undefined,
  live: Record<string, CanvasPosition>,
  mainRoutes: Route[],
  mainPositions: Record<string, CanvasPosition>
): Record<string, CanvasPosition> {
  const positions: Record<string, CanvasPosition> = {}
  const mainBottom = mainRoutes.reduce((bottom, route) => {
    const position = mainPositions[route.id]
    return position ? Math.max(bottom, position.y) : bottom
  }, 300)
  const rowY = mainBottom + NODE_HEIGHT + 144
  routes.forEach((route, index) => {
    const stored = live[route.id] || layout?.[route.id]
    positions[route.id] = stored || { x: 96 + index * COLUMN_GAP, y: rowY }
  })
  return positions
}

export function snapPosition(position: CanvasPosition, grid: [number, number] = SNAP_GRID): CanvasPosition {
  return {
    x: Math.round(position.x / grid[0]) * grid[0],
    y: Math.round(position.y / grid[1]) * grid[1],
  }
}
