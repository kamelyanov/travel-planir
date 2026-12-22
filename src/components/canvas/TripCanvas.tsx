import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import type { CanvasPosition, Trip } from '../../types'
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
  resolveAlternativePositions,
  resolveDetachedPositions,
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
import {
  getLiveStatus,
  getRouteFeasibility,
  getRouteTimingInsights,
  getTimeConflicts,
} from '../../utils/timeUtils'
import { CheckpointNode } from './CheckpointNode'
import { TransitionEdge } from './TransitionEdge'
import { CanvasHud } from './CanvasHud'

const nodeTypes = { checkpoint: CheckpointNode } as unknown as NodeTypes
const edgeTypes = { transition: TransitionEdge } as unknown as EdgeTypes

const ALT_COLOR = '#F59E0B'
const ACCENT_COLOR = '#3B82F6'
const LIVE_COLOR = '#10B981'
const MUTED_EDGE_COLOR = 'rgba(255,255,255,0.32)'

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
  const [livePositions, setLivePositions] = useState<Record<string, CanvasPosition>>({})
  const [showMinimap, setShowMinimap] = useState(false)

  const updateTripLayout = useTripStore((state) => state.updateTripLayout)
  const updateAlternativeLayout = useTripStore((state) => state.updateAlternativeLayout)
  const connectRoutes = useTripStore((state) => state.connectRoutes)
  const updateRoute = useTripStore((state) => state.updateRoute)
  const toggleRouteLock = useTripStore((state) => state.toggleRouteLock)
  const updateAlternativeRoute = useTripStore((state) => state.updateAlternativeRoute)
  const toggleAlternativeRouteLock = useTripStore((state) => state.toggleAlternativeRouteLock)
  const reorderAlternative = useTripStore((state) => state.reorderAlternative)
  const placeAlternativeRoute = useTripStore((state) => state.placeAlternativeRoute)
  const setAlternativeFork = useTripStore((state) => state.setAlternativeFork)
  const setAlternativeJoin = useTripStore((state) => state.setAlternativeJoin)
  const showToast = useModalStore((state) => state.showToast)

  const { setCenter, fitView } = useReactFlow()
  const fitPadding = useMemo(() => paddingFor(sidePanelOpen), [sidePanelOpen])

  useEffect(() => {
    setLivePositions({})
  }, [trip.id])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fitView({ padding: fitPadding, maxZoom: 1, duration: 320 })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [fitView, fitPadding, trip.id])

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
  const conflictIds = useMemo(
    () => new Set(getTimeConflicts(routes).map((index) => routes[index]?.id).filter(Boolean) as string[]),
    [routes]
  )
  const liveStatus = useMemo(() => getLiveStatus(trip, now), [trip, now])
  const resolvedAlternatives = useMemo(() => resolveAlternatives(trip), [trip])

  const positions = useMemo(
    () => resolveRoutePositions(routes, trip.layout, livePositions),
    [routes, trip.layout, livePositions]
  )

  const detachedPositions = useMemo(
    () => resolveDetachedPositions(detachedRoutes, trip.layout, livePositions, routes, positions),
    [detachedRoutes, trip.layout, livePositions, routes, positions]
  )

  const alternativePositions = useMemo(
    () => resolvedAlternatives.map((resolved, altIndex) => {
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
    }),
    [resolvedAlternatives, positions, livePositions, routes]
  )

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
        draggable: true,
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
          timingInsight: insights[index] ?? null,
          onToggleLock,
          onRename,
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
          draggable: true,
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
        draggable: true,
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
          timingInsight: null,
          isDetached: true,
          onToggleLock,
          onRename,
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
    onToggleLock,
    onRename,
    trip.id,
    toggleAlternativeRouteLock,
    updateAlternativeRoute,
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
          isActive: isSelected || isLive,
          isLive,
          currency: trip.currency || '₽',
          onSelect: handleEdgeSelect,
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
  }, [routes, resolvedAlternatives, selection, liveStatus, trip.currency, handleEdgeSelect])

  const nodesRef = useRef(nodes)
  nodesRef.current = nodes

  useEffect(() => {
    const handleFocus = (event: Event) => {
      const routeId = (event as CustomEvent<string>).detail
      const node = nodesRef.current.find((item) => item.id === routeId)
      if (!node) return
      setCenter(node.position.x + NODE_WIDTH / 2, node.position.y + NODE_HEIGHT / 2, {
        zoom: 1,
        duration: 450,
      })
    }
    window.addEventListener(FOCUS_CHECKPOINT_EVENT, handleFocus)
    return () => window.removeEventListener(FOCUS_CHECKPOINT_EVENT, handleFocus)
  }, [setCenter])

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

  const handleNodeDragStop: OnNodeDrag<CheckpointNodeType> = useCallback((_event, node) => {
    const snapped = snapPosition(node.position)
    setLivePositions((previous) => {
      const next = { ...previous }
      delete next[node.id]
      return next
    })
    const ownerAlternative = trip.alternatives?.find((alternative) =>
      alternative.routes.some((route) => route.id === node.id)
    )
    if (ownerAlternative) {
      updateAlternativeLayout(trip.id, ownerAlternative.id, node.id, snapped)
    } else {
      updateTripLayout(trip.id, node.id, snapped)
    }
  }, [trip.id, trip.alternatives, updateAlternativeLayout, updateTripLayout])

  const handleNodeClick: NodeMouseHandler<CheckpointNodeType> = useCallback((_event, node) => {
    onSelectionChange({ kind: 'route', id: node.id })
  }, [onSelectionChange])

  const handleEdgeClick: EdgeMouseHandler<TransitionEdgeType> = useCallback((_event, edge) => {
    onSelectionChange({ kind: 'edge', id: edge.id })
  }, [onSelectionChange])

  const handlePaneClick = useCallback(() => {
    onSelectionChange(null)
  }, [onSelectionChange])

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

  return (
    <div className="relative h-full w-full">
      <ReactFlow<CheckpointNodeType, TransitionEdgeType>
        key={trip.id}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStop={handleNodeDragStop}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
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
        defaultEdgeOptions={{ type: 'transition' }}
        className="tp-flow"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.6}
          color="rgba(255, 255, 255, 0.11)"
        />
      </ReactFlow>
      <CanvasHud
        fitPadding={fitPadding}
        showMinimap={showMinimap}
        onToggleMinimap={() => setShowMinimap((value) => !value)}
      />
    </div>
  )
}
