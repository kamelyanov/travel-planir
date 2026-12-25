import type { CanvasPosition, Route } from '../types'

export const NODE_WIDTH = 328
export const NODE_HEIGHT = 212
export const SNAP_GRID: [number, number] = [24, 24]
export const COLUMN_GAP = 368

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

export const MOBILE_VERTICAL_GAP = 64
export const MOBILE_LONG_PRESS_MS = 380
export const MOBILE_LONG_PRESS_CANCEL_DISTANCE = 9

/** Converts a screen-space pointer delta into flow coordinates for a mobile long-press drag. */
export function getMobileDragPosition(
  origin: CanvasPosition,
  deltaX: number,
  deltaY: number,
  zoom: number
): CanvasPosition {
  return {
    x: origin.x + deltaX / zoom,
    y: origin.y + deltaY / zoom,
  }
}

export function resolveMobileRoutePositions(
  routes: Route[],
  startIndex = 0
): Record<string, CanvasPosition> {
  return Object.fromEntries(routes.map((route, index) => [
    route.id,
    { x: 16, y: 96 + (startIndex + index) * (NODE_HEIGHT + MOBILE_VERTICAL_GAP) },
  ]))
}

export interface InsertionEdge {
  id: string
  source: string
  target: string
}

export interface DropInsertion {
  edgeId: string
  sourceId: string
  targetId: string
}

function getControlOffset(distance: number): number {
  return distance >= 0 ? distance * 0.5 : 0.34 * 25 * Math.sqrt(-distance)
}

function distanceToMainEdge(
  center: CanvasPosition,
  source: CanvasPosition,
  target: CanvasPosition,
  vertical: boolean,
  nodeWidth: number
): number {
  const sourceX = vertical ? source.x + nodeWidth / 2 : source.x + nodeWidth
  const sourceY = vertical ? source.y + NODE_HEIGHT : source.y + NODE_HEIGHT / 2
  const targetX = vertical ? target.x + nodeWidth / 2 : target.x
  const targetY = vertical ? target.y : target.y + NODE_HEIGHT / 2
  const controlOffset = getControlOffset(vertical ? targetY - sourceY : targetX - sourceX)
  const sourceControlX = vertical ? sourceX : sourceX + controlOffset
  const sourceControlY = vertical ? sourceY + controlOffset : sourceY
  const targetControlX = vertical ? targetX : targetX - controlOffset
  const targetControlY = vertical ? targetY - controlOffset : targetY
  let minimum = Number.POSITIVE_INFINITY

  for (let step = 1; step < 40; step += 1) {
    const t = step / 40
    const inverse = 1 - t
    const x = inverse ** 3 * sourceX
      + 3 * inverse ** 2 * t * sourceControlX
      + 3 * inverse * t ** 2 * targetControlX
      + t ** 3 * targetX
    const y = inverse ** 3 * sourceY
      + 3 * inverse ** 2 * t * sourceControlY
      + 3 * inverse * t ** 2 * targetControlY
      + t ** 3 * targetY
    minimum = Math.min(minimum, Math.hypot(center.x - x, center.y - y))
  }
  return minimum
}

export function findDropInsertion(
  draggedId: string,
  center: CanvasPosition,
  edges: InsertionEdge[],
  positions: Record<string, CanvasPosition>,
  maxDistance = 64,
  vertical = false,
  nodeWidth = NODE_WIDTH
): DropInsertion | null {
  let closest: (DropInsertion & { distance: number }) | null = null
  edges.forEach((edge) => {
    if (edge.source === draggedId || edge.target === draggedId) return
    const source = positions[edge.source]
    const target = positions[edge.target]
    if (!source || !target) return
    const distance = distanceToMainEdge(center, source, target, vertical, nodeWidth)
    if (distance <= maxDistance && (!closest || distance < closest.distance)) {
      closest = { edgeId: edge.id, sourceId: edge.source, targetId: edge.target, distance }
    }
  })
  return closest
}
