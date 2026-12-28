import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  useReactFlow,
  type Connection,
  type EdgeMouseHandler,
  type EdgeTypes,
  type FitViewOptions,
  type NodeMouseHandler,
  type NodeTypes,
  type OnNodeDrag,
  type OnNodesChange,
  type OnReconnect,
} from '@xyflow/react'
import { Copy, Lock, Moon, Navigation, Plus, Repeat, Settings2, Trash2, TriangleAlert, Unlink, Unlock } from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { CanvasPosition, ChecklistItem, Route, RouteUpdates, Trip, TransportType } from '../../types'
import type {
  CheckpointNodeType,
  Selection,
  TransitionEdgeType,
} from '../../types/canvas'
import { getAlternativeEdgeId, getEdgeId } from '../../types/canvas'
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  SNAP_GRID,
  findDropInsertion,
  getMobileDragPosition,
  resolveAlternativePositions,
  resolveDetachedPositions,
  resolveMobileRoutePositions,
  resolveRoutePositions,
  snapPosition,
} from '../../lib/canvasLayout'
import {
  getAlternativeConflictRouteIds,
  getEdgeDescriptor,
  resolveAlternatives,
} from '../../lib/alternatives'
import { getFeasibilityConflict } from '../../lib/routeStatus'
import { FOCUS_CHECKPOINT_EVENT } from '../../lib/scrollTo'
import { TRANSPORT_KEYS } from '../../constants/themes'
import { DOCK_DRAG_MIME, useRouteInsertion, type DockRouteKind } from '../../hooks/useRouteInsertion'
import { ContextMenu, type ContextMenuItem } from '../../components/ui/ContextMenu'
import { buildMapsDirectionsUrl } from '../../lib/navLinks'
import { parseIcsEvents } from '../../lib/textImport'
import { scrollToCheckpoint } from '../../lib/scrollTo'
import {
  formatDuration,
  getLiveStatus,
  getRouteFeasibility,
  getRouteTimingInsights,
  getTimeConflicts,
} from '../../utils/timeUtils'
import { CheckpointNode } from './CheckpointNode'
import { TransitionEdge } from './TransitionEdge'
import { CanvasHud } from './CanvasHud'
import { MobileRouteList } from './MobileRouteList'
import { TimeDistributorDialog } from '../Cards/TimeDistributorDialog'
import { getScheduleDeficitMinutes } from '../../lib/timeDistributor'

const nodeTypes = { checkpoint: CheckpointNode } as unknown as NodeTypes
const edgeTypes = { transition: TransitionEdge } as unknown as EdgeTypes

const ALT_COLOR = '#F59E0B'
const ACCENT_COLOR = 'rgb(var(--color-accent))'
const LIVE_COLOR = '#10B981'
const MUTED_EDGE_COLOR = 'var(--edge-color)'

type CanvasPadding = NonNullable<FitViewOptions['padding']>

const paddingFor = (sidePanelOpen: boolean): CanvasPadding => {
  if (!sidePanelOpen) return { top: '76px', right: '24px', bottom: '124px', left: '24px' }
  return window.innerWidth >= 1024
    ? { top: '84px', right: '408px', bottom: '124px', left: '32px' }
    : { top: '76px', right: '16px', bottom: '140px', left: '16px' }
}

const getEdgeColor = (selected: boolean, isLive: boolean, isAlternative: boolean): string => {
  if (selected) return ACCENT_COLOR
  if (isLive) return LIVE_COLOR
  if (isAlternative) return ALT_COLOR
  return MUTED_EDGE_COLOR
}

interface TripCanvasProps {
  trip: Trip
  now: Date
  selection: Selection | null
  sidePanelOpen: boolean
  onSelectionChange: (selection: Selection | null) => void
}

export function TripCanvas({ trip, now, selection, sidePanelOpen, onSelectionChange }: TripCanvasProps) {
  const routes = trip.routes
  const detachedRoutes = useMemo(() => trip.detachedRoutes || [], [trip.detachedRoutes])
  const direction = trip.calcDirection || 'forward'
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [livePositions, setLivePositions] = useState<Record<string, CanvasPosition>>({})
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const [showMinimap, setShowMinimap] = useState(false)
  const [multiIds, setMultiIds] = useState<string[]>([])
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; kind: 'route' | 'edge'; id: string } | null>(null)
  const [distributor, setDistributor] = useState<{ routeId: string; targetMinutes: number } | null>(null)

  const updateTripLayout = useTripStore((state) => state.updateTripLayout)
  const updateAlternativeLayout = useTripStore((state) => state.updateAlternativeLayout)
  const connectRoutes = useTripStore((state) => state.connectRoutes)
  const setTripDirection = useTripStore((state) => state.setTripDirection)
  const insertRouteOnEdge = useTripStore((state) => state.insertRouteOnEdge)
  const updateRoute = useTripStore((state) => state.updateRoute)
  const pinRouteField = useTripStore((state) => state.pinRouteField)
  const pinAlternativeRouteField = useTripStore((state) => state.pinAlternativeRouteField)
  const toggleRouteLock = useTripStore((state) => state.toggleRouteLock)
  const updateAlternativeRoute = useTripStore((state) => state.updateAlternativeRoute)
  const toggleAlternativeRouteLock = useTripStore((state) => state.toggleAlternativeRouteLock)
  const reorderAlternative = useTripStore((state) => state.reorderAlternative)
  const placeAlternativeRoute = useTripStore((state) => state.placeAlternativeRoute)
  const setAlternativeFork = useTripStore((state) => state.setAlternativeFork)
  const setAlternativeJoin = useTripStore((state) => state.setAlternativeJoin)
  const deleteRoute = useTripStore((state) => state.deleteRoute)
  const deleteRoutes = useTripStore((state) => state.deleteRoutes)
  const deleteAlternativeRoute = useTripStore((state) => state.deleteAlternativeRoute)
  const duplicateRoute = useTripStore((state) => state.duplicateRoute)
  const detachRoute = useTripStore((state) => state.detachRoute)
  
  const undo = useTripStore((state) => state.undo)
  const undoLastDelete = useTripStore((state) => state.undoLastDelete)
  const showToast = useModalStore((state) => state.showToast)
  const showConfirm = useModalStore((state) => state.showConfirm)

  const { setCenter, fitView, screenToFlowPosition, getViewport } = useReactFlow()
  const fitPadding = useMemo(() => paddingFor(sidePanelOpen), [sidePanelOpen])
  const mobileDragRef = useRef<{ id: string; position: CanvasPosition } | null>(null)
  const mobileClickSuppressRef = useRef(false)

  const insertion = useRouteInsertion(trip, useCallback((routeId: string) => {
    onSelectionChange({ kind: 'route', id: routeId })
  }, [onSelectionChange]))

  useEffect(() => {
    setLivePositions({})
    mobileDragRef.current = null
    setMultiIds([])
    setContextMenu(null)
    setDistributor(null)
  }, [trip.id])

  useEffect(() => {
    if (isMobile) return
    const timer = window.setTimeout(() => {
      void fitView({ padding: fitPadding, maxZoom: 1, duration: 320 })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [fitView, fitPadding, trip.id, isMobile])

  const onToggleLock = useCallback((routeId: string) => {
    toggleRouteLock(trip.id, routeId)
  }, [toggleRouteLock, trip.id])

  const onRename = useCallback((routeId: string, name: string) => {
    const route = routes.find((item) => item.id === routeId)
      || detachedRoutes.find((item) => item.id === routeId)
    if (!route) return
    updateRoute(trip.id, routeId, { destination: { ...route.destination, name } })
  }, [routes, detachedRoutes, trip.id, updateRoute])

  const feasibility = useMemo(
    () => getRouteFeasibility(routes, { direction, now }),
    [routes, direction, now]
  )
  const insights = useMemo(() => getRouteTimingInsights(routes), [routes])
  const deficitInfo = useMemo(() => {
    const index = insights.findIndex((insight) => insight?.hasConflict && insight.slackMinutes < 0)
    if (index < 0) return null
    const minutes = Math.abs(insights[index]?.slackMinutes ?? 0)
    if (minutes === 0) return null
    return {
      routeId: routes[index]?.id || null,
      minutes,
      routeName: routes[index]?.destination?.name || `Точка ${index + 1}`,
    }
  }, [insights, routes])
  const conflictIds = useMemo(
    () => new Set(getTimeConflicts(routes).map((index) => routes[index]?.id).filter(Boolean) as string[]),
    [routes]
  )
  const liveStatus = useMemo(() => getLiveStatus(trip, now), [trip, now])
  const resolvedAlternatives = useMemo(() => resolveAlternatives(trip), [trip])

  const nextTransport = useCallback((current?: TransportType): TransportType => {
    const index = TRANSPORT_KEYS.indexOf(current || 'walking')
    return TRANSPORT_KEYS[(index + 1) % TRANSPORT_KEYS.length]
  }, [])

  const cycleTransport = useCallback((route: Route, alternativeId?: string) => {
    const transportType = nextTransport(route.transportType)
    if (alternativeId) {
      updateAlternativeRoute(trip.id, alternativeId, route.id, { transportType })
    } else {
      updateRoute(trip.id, route.id, { transportType })
    }
    showToast(`Транспорт: ${transportType}`)
  }, [nextTransport, trip.id, updateAlternativeRoute, updateRoute, showToast])

  const positions = useMemo(
    () => isMobile
      ? { ...resolveMobileRoutePositions(routes), ...livePositions }
      : resolveRoutePositions(routes, trip.layout, livePositions),
    [routes, trip.layout, livePositions, isMobile]
  )
  const positionsRef = useRef(positions)
  positionsRef.current = positions
  const livePositionsRef = useRef(livePositions)
  livePositionsRef.current = livePositions

  const mainEdgeDescriptors = useMemo(
    () => routes.slice(0, -1).map((route, index) => ({
      id: getEdgeId(route.id, routes[index + 1].id),
      source: route.id,
      target: routes[index + 1].id,
    })),
    [routes]
  )

  const getCheckpointNodeWidth = useCallback(() => (
    isMobile ? Math.min(NODE_WIDTH, Math.max(0, window.innerWidth - 32)) : NODE_WIDTH
  ), [isMobile])

  const getNodeDropInsertion = useCallback((
    routeId: string,
    position: CanvasPosition,
    nodeWidth = getCheckpointNodeWidth()
  ) => findDropInsertion(
    routeId,
    { x: position.x + nodeWidth / 2, y: position.y + NODE_HEIGHT / 2 },
    mainEdgeDescriptors,
    positionsRef.current,
    64,
    isMobile,
    nodeWidth
  ), [getCheckpointNodeWidth, mainEdgeDescriptors, isMobile])

  const finishNodeDrag = useCallback((routeId: string, position: CanvasPosition, moved: boolean) => {
    const insertion = getNodeDropInsertion(routeId, position)
    const snapped = snapPosition(position)
    mobileDragRef.current = null
    mobileClickSuppressRef.current = isMobile && moved
    setDropTargetId(null)
    setLivePositions((previous) => {
      const next = { ...previous }
      delete next[routeId]
      return next
    })
    if (insertion) {
      insertRouteOnEdge(trip.id, routeId, insertion.sourceId, insertion.targetId, snapped)
      onSelectionChange({ kind: 'route', id: routeId })
      showToast('Точка встроена в маршрут · время пересчитано')
      return
    }
    if (isMobile) return
    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === routeId)
    )
    if (ownerAlternative) {
      updateAlternativeLayout(trip.id, ownerAlternative.id, routeId, snapped)
    } else {
      updateTripLayout(trip.id, routeId, snapped)
    }
  }, [
    getNodeDropInsertion,
    insertRouteOnEdge,
    isMobile,
    onSelectionChange,
    showToast,
    trip.alternatives,
    trip.id,
    updateAlternativeLayout,
    updateTripLayout,
  ])

  const handleMobileDragStart = useCallback((routeId: string) => {
    const position = positionsRef.current[routeId]
    if (!position) return
    mobileDragRef.current = { id: routeId, position }
  }, [])

  const handleMobileDragMove = useCallback((routeId: string, deltaX: number, deltaY: number) => {
    const drag = mobileDragRef.current
    if (!drag || drag.id !== routeId) return
    const zoom = getViewport().zoom || 1
    const position = snapPosition(getMobileDragPosition(drag.position, deltaX, deltaY, zoom))
    setLivePositions((previous) => ({ ...previous, [routeId]: position }))
    setDropTargetId(getNodeDropInsertion(routeId, position)?.edgeId ?? null)
  }, [getNodeDropInsertion, getViewport])

  const handleMobileDragEnd = useCallback((routeId: string, moved: boolean) => {
    const drag = mobileDragRef.current
    if (!drag || drag.id !== routeId) return
    const position = livePositionsRef.current[routeId] || drag.position
    finishNodeDrag(routeId, snapPosition(position), moved)
  }, [finishNodeDrag])

  const insertOnEdge = useCallback((sourceId: string, targetId: string) => {
    const from = positions[sourceId]
    const to = positions[targetId]
    const midpoint = from && to
      ? snapPosition({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })
      : undefined
    const created = insertion.addBetween(sourceId, targetId, midpoint)
    if (created) {
      onSelectionChange({ kind: 'route', id: created.id })
      showToast('Точка добавлена между карточками · время пересчитано')
    }
  }, [positions, insertion, onSelectionChange, showToast])

  const handleDeleteRoute = useCallback((routeId: string) => {
    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === routeId)
    )
    if (ownerAlternative) {
      deleteAlternativeRoute(trip.id, ownerAlternative.id, routeId)
      if (selection?.id === routeId) onSelectionChange(null)
      showToast('Точка альтернативы удалена')
      return
    }
    const isForkOrJoin = trip.alternatives?.some((alternative) =>
      alternative.forkRouteId === routeId || alternative.joinRouteId === routeId
    )
    const doDelete = () => {
      deleteRoute(trip.id, routeId)
      setMultiIds((previous) => previous.filter((id) => id !== routeId))
      if (selection?.id === routeId) onSelectionChange(null)
      showToast('Точка удалена', { label: 'Отменить', onClick: undoLastDelete }, 6000)
    }
    if (isForkOrJoin) {
      showConfirm(
        'Удалить точку?',
        'К ней привязан альтернативный путь — после удаления ветка будет удалена или перекреплена.',
        doDelete
      )
    } else {
      doDelete()
    }
  }, [
    trip.id,
    trip.alternatives,
    deleteRoute,
    deleteAlternativeRoute,
    undoLastDelete,
    selection,
    onSelectionChange,
    showToast,
    showConfirm,
  ])

  const openEditor = useCallback((routeId: string) => {
    onSelectionChange({ kind: 'route', id: routeId })
  }, [onSelectionChange])

  const closeDistributor = useCallback(() => setDistributor(null), [])

  const openResolver = useCallback((routeId: string) => {
    if (!routes.some((route) => route.id === routeId)) return
    const targetMinutes = getScheduleDeficitMinutes(routes)
    if (targetMinutes <= 0) {
      openEditor(routeId)
      return
    }
    setDistributor({ routeId, targetMinutes })
  }, [routes, openEditor])

  const handleTrimSelf = useCallback((routeId: string) => {
    const index = routes.findIndex((route) => route.id === routeId)
    const insight = insights[index]
    if (index < 0 || !insight?.hasConflict) return
    const route = routes[index]
    const maxStay = insight.maxStayMinutes
    const current = Math.max(0, route.stayDuration || 0)
    if (maxStay >= current) {
      showToast('Здесь уже максимум — нужно время у других точек, нажмите «распределить»')
      return
    }
    updateRoute(trip.id, routeId, { stayDuration: Math.max(0, maxStay) })
    showToast(`Пребывание урезано до ${formatDuration(Math.max(0, maxStay))} — время сходится`, { label: 'Отменить', onClick: undo }, 6000)
  }, [routes, insights, trip.id, updateRoute, showToast, undo])

  const updateCardRoute = useCallback((routeId: string, updates: RouteUpdates) => {
    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === routeId)
    )
    if (ownerAlternative) {
      updateAlternativeRoute(trip.id, ownerAlternative.id, routeId, updates)
    } else {
      updateRoute(trip.id, routeId, updates)
    }
  }, [trip.id, trip.alternatives, updateAlternativeRoute, updateRoute])

  const handleCardTimeChange = useCallback((
    routeId: string,
    field: 'startTime' | 'endTime' | 'eventTime',
    value: string
  ) => {
    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === routeId)
    )
    const pinField = field === 'startTime' ? 'arrival' : field === 'endTime' ? 'departure' : null
    // Direction is derived from where the user enters time: no visible mode switch.
    // The edited route itself never counts as an anchor for the opposite decision.
    const isLastMainRoute = !ownerAlternative && routes[routes.length - 1]?.id === routeId
    const isFirstMainRoute = !ownerAlternative && routes[0]?.id === routeId
    const otherAnchor = routes.some((item) => item.id !== routeId && (
      Boolean(item.isLocked)
      || (item.fixedField || []).some((itemField) => itemField === 'arrival' || itemField === 'departure')
    ))
    const finishRoute = routes[routes.length - 1]
    const finishAnchored = Boolean(finishRoute) && (
      finishRoute.id === routeId
        ? Boolean(value) && field !== 'endTime'
        : Boolean(finishRoute.eventTime)
          || Boolean(finishRoute.isLocked)
          || (finishRoute.fixedField || []).includes('arrival')
    )
    const switchToBackward = direction === 'forward' && isLastMainRoute && field !== 'endTime' && Boolean(value) && !otherAnchor
    const switchToForward = direction === 'backward' && isFirstMainRoute && field !== 'eventTime' && Boolean(value) && !finishAnchored
    if (pinField && value) {
      if (ownerAlternative) pinAlternativeRouteField(trip.id, ownerAlternative.id, routeId, pinField)
      else pinRouteField(trip.id, routeId, pinField)
    }
    if (field === 'eventTime') {
      updateCardRoute(routeId, { eventTime: value, acceptedLatenessMinutes: 0 })
    } else {
      const route = routes.find((item) => item.id === routeId)
        || detachedRoutes.find((item) => item.id === routeId)
        || ownerAlternative?.routes.find((item) => item.id === routeId)
      if (route) updateCardRoute(routeId, { dates: { ...route.dates, [field]: value } })
    }
    if (pinField && value) showToast('Время закреплено — маршрут пересчитан')
    if (switchToBackward) {
      setTripDirection(trip.id, 'backward')
      showToast('Время считается от финиша')
    } else if (switchToForward) {
      setTripDirection(trip.id, 'forward')
      showToast('Время считается от старта')
    }
  }, [direction, trip.id, trip.alternatives, routes, detachedRoutes, pinRouteField, pinAlternativeRouteField, updateCardRoute, showToast, setTripDirection])

  const handleCardStayChange = useCallback((routeId: string, minutes: number) => {
    updateCardRoute(routeId, { stayDuration: Math.max(0, Math.round(minutes) || 0) })
  }, [updateCardRoute])

  const handleCardNotesChange = useCallback((routeId: string, notes: string) => {
    updateCardRoute(routeId, { notes })
  }, [updateCardRoute])

  const handleCardChecklistChange = useCallback((routeId: string, checklist: ChecklistItem[]) => {
    updateCardRoute(routeId, { checklist })
  }, [updateCardRoute])

  const handleCardAddressChange = useCallback((routeId: string, address: string) => {
    const route = routes.find((item) => item.id === routeId)
      || detachedRoutes.find((item) => item.id === routeId)
      || trip.alternatives?.find((alternative) =>
          alternative.routes.some((item) => item.id === routeId)
        )?.routes.find((item) => item.id === routeId)
    if (route) updateCardRoute(routeId, { destination: { ...route.destination, address } })
  }, [routes, detachedRoutes, trip.alternatives, updateCardRoute])

  const alternativeRoutesCount = resolvedAlternatives.reduce((count, resolved) => count + resolved.routes.length, 0)
  const detachedPositions = useMemo(
    () => isMobile
      ? { ...resolveMobileRoutePositions(detachedRoutes, routes.length + alternativeRoutesCount), ...livePositions }
      : resolveDetachedPositions(detachedRoutes, trip.layout, livePositions, routes, positions),
    [detachedRoutes, trip.layout, livePositions, routes, positions, isMobile, alternativeRoutesCount]
  )

  const alternativePositions = useMemo(() => {
    return resolvedAlternatives.map((resolved, altIndex) => {
      if (isMobile) {
        const previousRoutesCount = resolvedAlternatives
          .slice(0, altIndex)
          .reduce((count, alternative) => count + alternative.routes.length, 0)
        const startIndex = routes.length + previousRoutesCount
        return { ...resolveMobileRoutePositions(resolved.routes, startIndex), ...livePositions }
      }
      const forkPosition = positions[resolved.forkRoute.id]
        || positions[routes[0]?.id]
        || { x: 96, y: 300 }
      return resolveAlternativePositions(
        resolved.routes,
        resolved.alternative.layout,
        livePositions,
        forkPosition,
        altIndex
      )
    })
  }, [resolvedAlternatives, positions, livePositions, routes, isMobile])

  const nodes = useMemo<CheckpointNodeType[]>(() => {
    const mainNodes: CheckpointNodeType[] = routes.map((route, index) => {
      const feasibilityConflict = getFeasibilityConflict(routes, feasibility, index)
      const isActive = Boolean(liveStatus && liveStatus.routeIndex === index && liveStatus.phase !== 'finished' && liveStatus.phase !== 'transit')
      const isSelected = selection?.kind === 'route' && selection.id === route.id
      return {
        id: route.id,
        type: 'checkpoint',
        position: positions[route.id],
        selected: isSelected,
        draggable: !isMobile,
        connectable: true,
        zIndex: isSelected ? 10 : 1,
        data: {
          route,
          index,
          isFirst: index === 0,
          isLast: index === routes.length - 1,
          hasConflict: conflictIds.has(route.id) || Boolean(feasibilityConflict),
          feasibilityMessage: feasibilityConflict?.message ?? null,
          isActive,
          direction,
          isMobile,
          onMobileDragStart: handleMobileDragStart,
          onMobileDragMove: handleMobileDragMove,
          onMobileDragEnd: handleMobileDragEnd,
          timingInsight: insights[index] ?? null,
          onToggleLock,
          onRename,
          onDelete: handleDeleteRoute,
          onInsertAfter: (routeId: string) => {
            const created = insertion.addAfter(routeId)
            if (created) onSelectionChange({ kind: 'route', id: created.id })
          },
          onOpenEditor: openEditor,
          onResolveConflict: openResolver,
          onTrimSelf: handleTrimSelf,
          onTimeChange: handleCardTimeChange,
          onStayChange: handleCardStayChange,
          onNotesChange: handleCardNotesChange,
          onAddressChange: handleCardAddressChange,
          onChecklistChange: handleCardChecklistChange,
        },
      }
    })

    const altNodes: CheckpointNodeType[] = []
    resolvedAlternatives.forEach((resolved, altIndex) => {
      const altInsights = getRouteTimingInsights(resolved.chain)
      const altFeasibility = getRouteFeasibility(resolved.chain, { direction, now })
      const altConflictIds = getAlternativeConflictRouteIds(resolved)
      const altLayout = alternativePositions[altIndex] || {}
      resolved.routes.forEach((route, index) => {
        const chainIndex = resolved.forkIndex + 1 + index
        const feasibilityConflict = getFeasibilityConflict(resolved.chain, altFeasibility, chainIndex)
        const isSelected = selection?.kind === 'route' && selection.id === route.id
        altNodes.push({
          id: route.id,
          type: 'checkpoint',
          position: altLayout[route.id] || { x: 96, y: 600 },
          selected: isSelected,
          draggable: !isMobile,
          connectable: true,
          zIndex: isSelected ? 10 : 1,
          data: {
            route,
            index,
            isFirst: false,
            isLast: false,
            hasConflict: altConflictIds.has(route.id) || Boolean(feasibilityConflict),
            feasibilityMessage: feasibilityConflict?.message ?? null,
            isActive: false,
            direction,
            isMobile,
            onMobileDragStart: handleMobileDragStart,
            onMobileDragMove: handleMobileDragMove,
            onMobileDragEnd: handleMobileDragEnd,
            timingInsight: altInsights[chainIndex] ?? null,
            alternativeId: resolved.alternative.id,
            alternativeName: resolved.alternative.name,
            isAlternative: true,
            onToggleLock: (routeId: string) => {
              toggleAlternativeRouteLock(trip.id, resolved.alternative.id, routeId)
            },
            onRename: (routeId: string, name: string) => {
              const target = resolved.routes.find((item) => item.id === routeId)
              if (!target) return
              updateAlternativeRoute(trip.id, resolved.alternative.id, routeId, {
                destination: { ...target.destination, name },
              })
            },
            onDelete: handleDeleteRoute,
            onOpenEditor: openEditor,
            onTrimSelf: handleTrimSelf,
            onTimeChange: handleCardTimeChange,
            onStayChange: handleCardStayChange,
            onNotesChange: handleCardNotesChange,
            onAddressChange: handleCardAddressChange,
            onChecklistChange: handleCardChecklistChange,
          },
        })
      })
    })

    const detachedNodes: CheckpointNodeType[] = detachedRoutes.map((route) => {
      const isSelected = selection?.kind === 'route' && selection.id === route.id
      return {
        id: route.id,
        type: 'checkpoint',
        position: detachedPositions[route.id] || { x: 96, y: 720 },
        selected: isSelected,
        draggable: !isMobile,
        connectable: true,
        zIndex: isSelected ? 10 : 1,
        data: {
          route,
          index: -1,
          isFirst: false,
          isLast: false,
          hasConflict: false,
          feasibilityMessage: null,
          isActive: false,
          direction,
          isMobile,
          onMobileDragStart: handleMobileDragStart,
          onMobileDragMove: handleMobileDragMove,
          onMobileDragEnd: handleMobileDragEnd,
          timingInsight: null,
          isDetached: true,
          onToggleLock,
          onRename,
          onDelete: handleDeleteRoute,
          onOpenEditor: openEditor,
          onTrimSelf: handleTrimSelf,
          onTimeChange: handleCardTimeChange,
          onStayChange: handleCardStayChange,
          onNotesChange: handleCardNotesChange,
          onAddressChange: handleCardAddressChange,
          onChecklistChange: handleCardChecklistChange,
        },
      }
    })

    return [...mainNodes, ...altNodes, ...detachedNodes]
  }, [
    routes,
    detachedRoutes,
    resolvedAlternatives,
    alternativePositions,
    detachedPositions,
    feasibility,
    liveStatus,
    selection,
    positions,
    conflictIds,
    insights,
    direction,
    now,
    isMobile,
    handleMobileDragStart,
    handleMobileDragMove,
    handleMobileDragEnd,
    onToggleLock,
    onRename,
    handleDeleteRoute,
    insertion,
    openEditor,
    openResolver,
    handleTrimSelf,
    onSelectionChange,
    trip.id,
    toggleAlternativeRouteLock,
    updateAlternativeRoute,
    handleCardTimeChange,
    handleCardStayChange,
    handleCardNotesChange,
    handleCardAddressChange,
    handleCardChecklistChange,
  ])

  const handleEdgeSelect = useCallback((edgeId: string) => {
    onSelectionChange({ kind: 'edge', id: edgeId })
  }, [onSelectionChange])

  const edges = useMemo<TransitionEdgeType[]>(() => {
    const mainEdges: TransitionEdgeType[] = routes.slice(0, -1).map((route, index) => {
      const toRoute = routes[index + 1]
      const id = getEdgeId(route.id, toRoute.id)
      const isSelected = selection?.kind === 'edge' && selection.id === id
      const isLive = liveStatus?.phase === 'transit' && liveStatus.routeIndex === index
      return {
        id,
        source: route.id,
        target: toRoute.id,
        type: 'transition',
        selected: isSelected,
        reconnectable: true,
        zIndex: isSelected || isLive ? 5 : 0,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: getEdgeColor(isSelected, isLive, false),
          width: 16,
          height: 16,
        },
        data: {
          fromRoute: route,
          toRoute,
          legRoute: route,
          isActive: isSelected || isLive || dropTargetId === id,
          isLive,
          isInsertionTarget: dropTargetId === id,
          currency: trip.currency || '₽',
          onSelect: handleEdgeSelect,
          onInsertBetween: () => insertOnEdge(route.id, toRoute.id),
          onCycleTransport: () => cycleTransport(route),
        },
      }
    })

    const altEdges: TransitionEdgeType[] = []
    resolvedAlternatives.forEach((resolved) => {
      const altRoutes = resolved.routes
      if (altRoutes.length === 0) return
      const alternative = resolved.alternative
      const firstRoute = altRoutes[0]
      const lastRoute = altRoutes[altRoutes.length - 1]

      const buildAltEdge = (
        id: string,
        sourceId: string,
        targetId: string,
        fromRoute: typeof firstRoute,
        toRoute: typeof firstRoute,
        legRoute: typeof firstRoute,
        role: 'alt-fork' | 'alt-internal' | 'alt-join'
      ): TransitionEdgeType => {
        const isSelected = selection?.kind === 'edge' && selection.id === id
        return {
          id,
          source: sourceId,
          target: targetId,
          type: 'transition',
          selected: isSelected,
          reconnectable: true,
          zIndex: isSelected ? 6 : 2,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: getEdgeColor(isSelected, false, true),
            width: 16,
            height: 16,
          },
          data: {
            fromRoute,
            toRoute,
            legRoute,
            isActive: isSelected,
            isLive: false,
            currency: trip.currency || '₽',
            onSelect: handleEdgeSelect,
            alternativeId: alternative.id,
            alternativeName: alternative.name,
            isAlternative: true,
            alternativeEdgeRole: role,
            onCycleTransport: role === 'alt-fork'
              ? undefined
              : () => cycleTransport(legRoute, alternative.id),
          },
        }
      }

      altEdges.push(buildAltEdge(
        getAlternativeEdgeId(alternative.id, alternative.forkRouteId, firstRoute.id),
        alternative.forkRouteId,
        firstRoute.id,
        resolved.forkRoute,
        firstRoute,
        resolved.entryRoute,
        'alt-fork'
      ))

      altRoutes.slice(0, -1).forEach((route, index) => {
        const nextRoute = altRoutes[index + 1]
        altEdges.push(buildAltEdge(
          getAlternativeEdgeId(alternative.id, route.id, nextRoute.id),
          route.id,
          nextRoute.id,
          route,
          nextRoute,
          route,
          'alt-internal'
        ))
      })

      altEdges.push(buildAltEdge(
        getAlternativeEdgeId(alternative.id, lastRoute.id, alternative.joinRouteId),
        lastRoute.id,
        alternative.joinRouteId,
        lastRoute,
        resolved.joinRoute,
        lastRoute,
        'alt-join'
      ))
    })

    return [...mainEdges, ...altEdges]
  }, [routes, resolvedAlternatives, selection, liveStatus, trip.currency, handleEdgeSelect, dropTargetId, insertOnEdge, cycleTransport])

  const nodesRef = useRef(nodes)
  nodesRef.current = nodes

  useEffect(() => {
    const handleFocus = (event: Event) => {
      const routeId = (event as CustomEvent<string>).detail
      const node = nodesRef.current.find((item) => item.id === routeId)
      if (!node) return
      if (isMobile) {
        document.getElementById(`checkpoint-${routeId}`)?.scrollIntoView({ block: 'center' })
        return
      }
      setCenter(node.position.x + NODE_WIDTH / 2, node.position.y + NODE_HEIGHT / 2, {
        zoom: 1,
        duration: 450,
      })
    }
    window.addEventListener(FOCUS_CHECKPOINT_EVENT, handleFocus)
    return () => window.removeEventListener(FOCUS_CHECKPOINT_EVENT, handleFocus)
  }, [setCenter, isMobile])

  const handleNodesChange: OnNodesChange<CheckpointNodeType> = useCallback((changes) => {
    setLivePositions((previous) => {
      let next: Record<string, CanvasPosition> | null = null
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          if (!next) next = { ...previous }
          next[change.id] = change.position
        }
      }
      return next ?? previous
    })
  }, [])

  const getDropInsertion = useCallback((node: CheckpointNodeType) => {
    const isAlternative = trip.alternatives?.some((alternative) =>
      alternative.routes.some((route) => route.id === node.id)
    )
    if (isAlternative) return null
    const nodeWidth = node.measured?.width || getCheckpointNodeWidth()
    return getNodeDropInsertion(node.id, node.position, nodeWidth)
  }, [trip.alternatives, getCheckpointNodeWidth, getNodeDropInsertion])

  const handleNodeDrag: OnNodeDrag<CheckpointNodeType> = useCallback((_event, node) => {
    setDropTargetId(getDropInsertion(node)?.edgeId ?? null)
  }, [getDropInsertion])

  const handleNodeDragStop: OnNodeDrag<CheckpointNodeType> = useCallback((_event, node) => {
    finishNodeDrag(node.id, node.position, true)
  }, [finishNodeDrag])

  const handleNodeClick: NodeMouseHandler<CheckpointNodeType> = useCallback((event, node) => {
    if (mobileClickSuppressRef.current) {
      mobileClickSuppressRef.current = false
      return
    }
    if (event.shiftKey) {
      setMultiIds((previous) =>
        previous.includes(node.id)
          ? previous.filter((id) => id !== node.id)
          : [...previous, node.id]
      )
      return
    }
    setMultiIds([])
    onSelectionChange({ kind: 'route', id: node.id })
  }, [onSelectionChange])

  const handleEdgeClick: EdgeMouseHandler<TransitionEdgeType> = useCallback((_event, edge) => {
    onSelectionChange({ kind: 'edge', id: edge.id })
  }, [onSelectionChange])

  const handlePaneClick = useCallback(() => {
    setMultiIds([])
    onSelectionChange(null)
  }, [onSelectionChange])

  const handleNodeContextMenu: NodeMouseHandler<CheckpointNodeType> = useCallback((event, node) => {
    event.preventDefault()
    setContextMenu({ x: event.clientX, y: event.clientY, kind: 'route', id: node.id })
  }, [])

  const handleEdgeContextMenu: EdgeMouseHandler<TransitionEdgeType> = useCallback((event, edge) => {
    event.preventDefault()
    setContextMenu({ x: event.clientX, y: event.clientY, kind: 'edge', id: edge.id })
  }, [])

  const closeContextMenu = useCallback(() => setContextMenu(null), [])

  const contextMenuItems = useMemo<ContextMenuItem[]>(() => {
    if (!contextMenu) return []
    if (contextMenu.kind === 'edge') {
      const descriptor = getEdgeDescriptor(trip, contextMenu.id)
      if (!descriptor) return []
      const items: ContextMenuItem[] = [
        { label: 'Открыть параметры переезда', icon: <Settings2 size={13} />, onClick: () => onSelectionChange({ kind: 'edge', id: contextMenu.id }) },
      ]
      if (descriptor.kind === 'main') {
        items.push({
          label: 'Добавить точку между',
          icon: <Plus size={13} />,
          onClick: () => insertOnEdge(descriptor.sourceId, descriptor.targetId),
        })
        const navFrom = routes.find((route) => route.id === descriptor.sourceId)
        const navTo = routes.find((route) => route.id === descriptor.targetId)
        const navUrl = navFrom && navTo ? buildMapsDirectionsUrl(navFrom, navTo) : null
        if (navUrl) {
          items.push({
            label: 'Открыть в навигаторе',
            icon: <Navigation size={13} />,
            onClick: () => window.open(navUrl, '_blank', 'noreferrer'),
          })
        }
        const legRoute = routes.find((route) => route.id === descriptor.sourceId)
        if (legRoute) {
          items.push({ label: 'Сменить транспорт', icon: <Repeat size={13} />, onClick: () => cycleTransport(legRoute) })
        }
      }
      return items
    }

    const routeId = contextMenu.id
    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === routeId)
    )
    const isMainRoute = routes.some((route) => route.id === routeId)
    const route = routes.find((item) => item.id === routeId)
      || (trip.detachedRoutes || []).find((item) => item.id === routeId)
      || ownerAlternative?.routes.find((item) => item.id === routeId)
    if (!route) return []

    const items: ContextMenuItem[] = [
      { label: 'Открыть параметры', icon: <Settings2 size={13} />, onClick: () => onSelectionChange({ kind: 'route', id: routeId }) },
    ]
    if (isMainRoute || ownerAlternative) {
      items.push({
        label: 'Дублировать точку',
        icon: <Copy size={13} />,
        onClick: () => {
          const copy = duplicateRoute(trip.id, routeId)
          if (copy) onSelectionChange({ kind: 'route', id: copy.id })
        },
      })
    }
    if (isMainRoute && routes.length > 2 && route.pointType === 'normal') {
      items.push({
        label: 'Отсоединить от маршрута',
        icon: <Unlink size={13} />,
        onClick: () => {
          detachRoute(trip.id, routeId)
          showToast('Точка отсоединена от маршрута', { label: 'Отменить', onClick: undoLastDelete }, 6000)
        },
      })
      items.push({
        label: route.isOvernight ? 'Обычная точка' : 'Сделать ночёвкой',
        icon: <Moon size={13} />,
        onClick: () => updateRoute(trip.id, routeId, { isOvernight: !route.isOvernight }),
      })
    }
    const locked = Boolean(route.isLocked)
    items.push({
      label: locked ? 'Снять закрепление времени' : 'Закрепить время',
      icon: locked ? <Unlock size={13} /> : <Lock size={13} />,
      onClick: () => {
        if (ownerAlternative) toggleAlternativeRouteLock(trip.id, ownerAlternative.id, routeId)
        else toggleRouteLock(trip.id, routeId)
      },
    })
    items.push({ label: 'Удалить точку', icon: <Trash2 size={13} />, danger: true, onClick: () => handleDeleteRoute(routeId) })
    return items
  }, [
    contextMenu,
    trip,
    routes,
    onSelectionChange,
    insertOnEdge,
    cycleTransport,
    duplicateRoute,
    detachRoute,
    toggleRouteLock,
    toggleAlternativeRouteLock,
    handleDeleteRoute,
    updateRoute,
    showToast,
    undoLastDelete,
  ])

  const handleBatchDelete = useCallback(() => {
    const ids = multiIds.filter((id) => routes.some((route) => route.id === id))
    if (ids.length === 0) return
    deleteRoutes(trip.id, ids)
    setMultiIds([])
    onSelectionChange(null)
    showToast(`Удалено точек: ${ids.length}`, { label: 'Отменить', onClick: undoLastDelete }, 6000)
  }, [multiIds, routes, trip.id, deleteRoutes, onSelectionChange, showToast, undoLastDelete])

  const handleBatchLock = useCallback((lock: boolean) => {
    multiIds.forEach((id) => {
      const route = routes.find((item) => item.id === id)
      if (!route || route.isLocked === lock) return
      toggleRouteLock(trip.id, id)
    })
  }, [multiIds, routes, trip.id, toggleRouteLock])

  const handleDragOver = useCallback((event: DragEvent) => {
    const hasDock = event.dataTransfer.types.includes(DOCK_DRAG_MIME)
    const hasFiles = event.dataTransfer.types.includes('Files')
    if (!hasDock && !hasFiles) return
    event.preventDefault()
    event.dataTransfer.dropEffect = hasDock ? 'copy' : 'copy'
  }, [])

  const handleDrop = useCallback(async (event: DragEvent) => {
    const file = event.dataTransfer.files?.[0]
    if (file && (file.name.toLowerCase().endsWith('.ics') || file.type.includes('calendar'))) {
      event.preventDefault()
      const text = await file.text()
      const points = parseIcsEvents(text)
      if (points.length === 0) {
        showToast('В файле не нашлось событий для импорта')
        return
      }
      const createdId = insertion.addPoints(points)
      if (createdId) {
        onSelectionChange({ kind: 'route', id: createdId })
        showToast(`Добавлено точек из календаря: ${points.length}`)
      }
      return
    }
    const kind = event.dataTransfer.getData(DOCK_DRAG_MIME) as DockRouteKind | ''
    if (!kind) return
    event.preventDefault()
    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY })
    const hit = findDropInsertion(
      '',
      point,
      mainEdgeDescriptors,
      positions,
      64,
      isMobile,
      NODE_WIDTH
    )
    if (hit) {
      const created = insertion.addBetween(hit.sourceId, hit.targetId, snapPosition(point))
      if (created) {
        onSelectionChange({ kind: 'route', id: created.id })
        showToast('Точка встроена в маршрут · время пересчитано')
      }
      return
    }
    insertion.addAt(kind)
  }, [screenToFlowPosition, mainEdgeDescriptors, positions, isMobile, insertion, onSelectionChange, showToast])

  const handleConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) return
    const { source, target } = connection
    const mainIds = new Set(routes.map((route) => route.id))
    const detachedIds = new Set(detachedRoutes.map((route) => route.id))
    if (mainIds.has(source) && mainIds.has(target)) {
      connectRoutes(trip.id, source, target)
      return
    }
    if (
      (mainIds.has(source) && detachedIds.has(target))
      || (detachedIds.has(source) && mainIds.has(target))
    ) {
      connectRoutes(trip.id, source, target)
      return
    }
    if (detachedIds.has(source) && detachedIds.has(target)) {
      showToast('Соедините висящую карточку с точкой основного маршрута')
      return
    }
    const sourceAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === source)
    )
    const targetAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === target)
    )
    if (sourceAlternative && targetAlternative && sourceAlternative.id === targetAlternative.id) {
      reorderAlternative(trip.id, sourceAlternative.id, source, target)
      return
    }
    showToast('Соединяйте точки основного маршрута, висящую карточку с маршрутом или точки одного альтернативного пути')
  }, [routes, detachedRoutes, trip.id, trip.alternatives, connectRoutes, reorderAlternative, showToast])

  const handleReconnect: OnReconnect<TransitionEdgeType> = useCallback((oldEdge, connection) => {
    if (!connection.source || !connection.target) return
    const { source, target } = connection
    const descriptor = getEdgeDescriptor(trip, oldEdge.id)
    if (!descriptor) return
    const mainIds = new Set(trip.routes.map((route) => route.id))
    const detachedIds = new Set((trip.detachedRoutes || []).map((route) => route.id))

    if (descriptor.kind === 'main') {
      if (
        (mainIds.has(source) && mainIds.has(target))
        || (mainIds.has(source) && detachedIds.has(target))
        || (detachedIds.has(source) && mainIds.has(target))
      ) {
        connectRoutes(trip.id, source, target)
      } else {
        showToast('Основной путь можно перекрепить к точке маршрута или к висящей карточке')
      }
      return
    }

    const alternative = trip.alternatives?.find((item) => item.id === descriptor.alternativeId)
    if (!alternative) return
    const altIds = new Set(alternative.routes.map((route) => route.id))

    if (descriptor.kind === 'alt-internal') {
      if (altIds.has(source) && altIds.has(target)) {
        reorderAlternative(trip.id, alternative.id, source, target)
      } else {
        showToast('Точки альтернативы можно перекреплять только внутри неё')
      }
      return
    }

    if (descriptor.kind === 'alt-fork') {
      if (!mainIds.has(source) || !altIds.has(target)) {
        showToast('Начало альтернативы крепится к точке основного маршрута и её первой остановке')
        return
      }
      const forkIndex = trip.routes.findIndex((route) => route.id === source)
      const joinIndex = trip.routes.findIndex((route) => route.id === alternative.joinRouteId)
      if (forkIndex < 0 || joinIndex < 0 || joinIndex <= forkIndex) {
        showToast('Начало альтернативы должно быть раньше точки возврата на основной маршрут')
        return
      }
      if (target !== alternative.routes[0]?.id) {
        placeAlternativeRoute(trip.id, alternative.id, target, 'start')
      }
      if (source !== alternative.forkRouteId) {
        setAlternativeFork(trip.id, alternative.id, source)
      }
      return
    }

    if (!altIds.has(source) || !mainIds.has(target)) {
      showToast('Конец альтернативы крепится от её последней остановки к точке основного маршрута')
      return
    }
    const joinIndex = trip.routes.findIndex((route) => route.id === target)
    const forkIndex = trip.routes.findIndex((route) => route.id === alternative.forkRouteId)
    if (joinIndex < 0 || forkIndex < 0 || joinIndex <= forkIndex) {
      showToast('Точка возврата должна быть позже начала альтернативы на основном маршруте')
      return
    }
    if (source !== alternative.routes[alternative.routes.length - 1]?.id) {
      placeAlternativeRoute(trip.id, alternative.id, source, 'end')
    }
    if (target !== alternative.joinRouteId) {
      setAlternativeJoin(trip.id, alternative.id, target)
    }
  }, [
    trip,
    connectRoutes,
    reorderAlternative,
    placeAlternativeRoute,
    setAlternativeFork,
    setAlternativeJoin,
    showToast,
  ])

  const distributorRoute = distributor
    ? routes.find((route) => route.id === distributor.routeId) || null
    : null

  return (
    <div className="relative h-full w-full" onDragOver={handleDragOver} onDrop={handleDrop}>
      {isMobile ? (
        <MobileRouteList nodes={nodes} edges={edges} onDismiss={handlePaneClick} />
      ) : (
        <>
          <ReactFlow<CheckpointNodeType, TransitionEdgeType>
            key={trip.id}
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={handleNodesChange}
            onNodeDrag={handleNodeDrag}
            onNodeDragStop={handleNodeDragStop}
            onNodeClick={handleNodeClick}
            onNodeContextMenu={handleNodeContextMenu}
            onEdgeClick={handleEdgeClick}
            onEdgeContextMenu={handleEdgeContextMenu}
            onPaneClick={handlePaneClick}
            onConnect={handleConnect}
            onReconnect={handleReconnect}
            edgesReconnectable
            reconnectRadius={20}
            fitView
            fitViewOptions={{ padding: fitPadding, maxZoom: 1 }}
            minZoom={0.25}
            maxZoom={1.75}
            snapToGrid
            snapGrid={SNAP_GRID}
            zoomOnDoubleClick={false}
            panOnScroll={false}
            selectionOnDrag={false}
            nodesConnectable
            nodesDraggable
            elementsSelectable
            onlyRenderVisibleElements
            defaultEdgeOptions={{ type: 'transition' }}
            className="tp-flow"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.6}
              color="var(--dot-color)"
              bgColor="rgb(var(--color-canvas))"
            />
          </ReactFlow>
          <CanvasHud
            fitPadding={fitPadding}
            showMinimap={showMinimap}
            onToggleMinimap={() => setShowMinimap((value) => !value)}
          />
        </>
      )}
      {deficitInfo && !isMobile && (
        <button
          type="button"
          onClick={() => deficitInfo.routeId && scrollToCheckpoint(deficitInfo.routeId)}
          className="pointer-events-auto absolute left-1/2 top-[68px] z-20 -translate-x-1/2 print-hidden inline-flex items-center gap-2 rounded-full bg-danger px-4 py-2 text-[12px] font-semibold text-white shadow-node hover:bg-rose-600 transition-colors animate-context-menu-in"
          title={`Проблемная точка: ${deficitInfo.routeName}`}
        >
          <TriangleAlert size={13} className="flex-shrink-0" />
          Не хватает {formatDuration(deficitInfo.minutes)} до дедлайна
          {deficitInfo.routeId && <span className="font-normal text-white/85">· показать точку</span>}
        </button>
      )}
      {multiIds.length > 0 && (
        <div className="pointer-events-auto absolute left-1/2 top-[118px] z-30 -translate-x-1/2 print-hidden">
          <div className="hud-pill flex items-center gap-1 p-1">
            <span className="px-2 text-[11px] font-medium text-ink-muted tnum">Выбрано: {multiIds.length}</span>
            <span className="w-px h-5 bg-line mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleBatchLock(true)}
              className="rounded-full px-2.5 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink hover:bg-white/[0.07] transition-colors"
            >
              Закрепить
            </button>
            <button
              type="button"
              onClick={() => handleBatchLock(false)}
              className="rounded-full px-2.5 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink hover:bg-white/[0.07] transition-colors"
            >
              Снять
            </button>
            <button
              type="button"
              onClick={handleBatchDelete}
              className="rounded-full px-2.5 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/10 transition-colors"
            >
              Удалить
            </button>
            <span className="w-px h-5 bg-line mx-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setMultiIds([])}
              className="rounded-full px-2.5 py-1.5 text-[11px] font-medium text-ink-dim hover:text-ink hover:bg-white/[0.07] transition-colors"
            >
              Сбросить
            </button>
          </div>
        </div>
      )}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={closeContextMenu}
        />
      )}
      {distributor && distributorRoute && (
        <TimeDistributorDialog
          key={`${distributor.routeId}:${distributor.targetMinutes}`}
          tripId={trip.id}
          routes={routes}
          direction={direction}
          targetMinutes={distributor.targetMinutes}
          sourceRouteId={distributor.routeId}
          sourceRouteName={distributorRoute.destination.name || 'Без названия'}
          onClose={closeDistributor}
          onOpenEditor={() => {
            const routeId = distributor.routeId
            closeDistributor()
            openEditor(routeId)
          }}
        />
      )}
    </div>
  )
}
