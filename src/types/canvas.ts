import type { Edge, Node } from '@xyflow/react'
import type { CalcDirection, ChecklistItem, Route, RouteTimingInsightOrNull } from './index'

export type Selection =
  | { kind: 'route'; id: string }
  | { kind: 'edge'; id: string }

export interface CheckpointNodeData extends Record<string, unknown> {
  route: Route
  index: number
  isFirst: boolean
  isLast: boolean
  hasConflict: boolean
  feasibilityMessage: string | null
  isActive: boolean
  direction: CalcDirection
  timingInsight: RouteTimingInsightOrNull
  alternativeId?: string
  alternativeName?: string
  isAlternative?: boolean
  isDetached?: boolean
  isMobile?: boolean
  onMobileDragStart?: (routeId: string) => void
  onMobileDragMove?: (routeId: string, deltaX: number, deltaY: number) => void
  onMobileDragEnd?: (routeId: string, moved: boolean) => void
  onToggleLock: (routeId: string) => void
  onRename: (routeId: string, name: string) => void
  onDelete?: (routeId: string) => void
  onInsertAfter?: (routeId: string) => void
  onOpenEditor?: (routeId: string) => void
  onResolveConflict?: (routeId: string) => void
  onDistribute?: (routeId: string) => void
  onTrimSelf?: (routeId: string) => void
  onTimeChange?: (routeId: string, field: 'startTime' | 'endTime' | 'eventTime', value: string) => void
  onStayChange?: (routeId: string, minutes: number) => void
  onNotesChange?: (routeId: string, notes: string) => void
  onAddressChange?: (routeId: string, address: string) => void
  onChecklistChange?: (routeId: string, checklist: ChecklistItem[]) => void
}

export type CheckpointNodeType = Node<CheckpointNodeData, 'checkpoint'>

export type AlternativeEdgeRole = 'alt-fork' | 'alt-internal' | 'alt-join'

export interface TransitionEdgeData extends Record<string, unknown> {
  fromRoute: Route
  toRoute: Route
  legRoute?: Route
  isActive: boolean
  isLive: boolean
  isInsertionTarget?: boolean
  currency: string
  onSelect: (edgeId: string) => void
  onInsertBetween?: () => void
  onCycleTransport?: () => void
  alternativeId?: string
  alternativeName?: string
  isAlternative?: boolean
  alternativeEdgeRole?: AlternativeEdgeRole
}

export type TransitionEdgeType = Edge<TransitionEdgeData, 'transition'>

export function getEdgeId(fromRouteId: string, toRouteId: string): string {
  return `${fromRouteId}->${toRouteId}`
}

export function getAlternativeEdgeId(alternativeId: string, fromRouteId: string, toRouteId: string): string {
  return `alt:${alternativeId}:${fromRouteId}->${toRouteId}`
}
