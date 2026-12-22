import { memo } from 'react'
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react'
import { Lock } from 'lucide-react'
import { TRANSPORT_TYPES } from '../../constants/themes'
import type { TransitionEdgeType } from '../../types/canvas'
import {
  formatDuration,
  getHeadwayMinutes,
  getTravelDurationMinutes,
  getWaitMinutes,
} from '../../utils/timeUtils'

function TransitionEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  selected,
  data,
}: EdgeProps<TransitionEdgeType>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.34,
  })

  if (!data) return null
  const { fromRoute, toRoute, legRoute, isLive, currency, onSelect, isAlternative, alternativeName, alternativeEdgeRole } = data
  const leg = legRoute || fromRoute
  const transport = TRANSPORT_TYPES[leg.transportType || 'walking'] || TRANSPORT_TYPES.walking
  const duration = getTravelDurationMinutes(leg)
  const headway = getHeadwayMinutes(leg)
  const wait = getWaitMinutes(leg)
  const isFixed = leg.fixedField?.includes('travelDuration') || false
  const isHighlighted = selected || isLive

  const strokeColor = selected
    ? '#3B82F6'
    : isLive
      ? '#10B981'
      : isAlternative
        ? 'rgba(245,158,11,0.75)'
        : 'rgba(255,255,255,0.22)'
  const chipClass = selected
    ? 'border-accent/70 bg-accent-soft text-blue-100'
    : isLive
      ? 'border-positive/50 bg-positive-soft text-emerald-200'
      : isAlternative
        ? 'border-amber-400/45 bg-amber-500/10 text-amber-200 hover:text-amber-100 hover:border-amber-300/70'
        : 'border-line bg-surface/90 text-ink-muted hover:text-ink hover:border-line-strong'

  const tooltip = [
    `${transport.name} · ${formatDuration(duration)}`,
    `${fromRoute.dates.endTime || '--:--'} → ${toRoute.dates.startTime || '--:--'}`,
    headway > 0 ? `каждые ${headway} мин` : '',
    wait > 0 ? `ждать ${wait} мин` : '',
    leg.cost > 0 ? `${leg.cost} ${currency}` : '',
    leg.details || '',
    isAlternative ? `Альтернатива «${alternativeName || 'вариант'}»` : '',
    alternativeEdgeRole === 'alt-fork' || alternativeEdgeRole === 'alt-join'
      ? 'Потяните конец стрелки, чтобы перекрепить ветку'
      : '',
  ].filter(Boolean).join(' · ')

  return (
    <>
      {isHighlighted && (
        <path
          d={edgePath}
          fill="none"
          stroke={selected ? 'rgba(59,130,246,0.18)' : 'rgba(16,185,129,0.16)'}
          strokeWidth={10}
          strokeLinecap="round"
          style={{ pointerEvents: 'none' }}
        />
      )}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        className={isHighlighted ? 'animate-edge-flow' : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.4 : isHighlighted ? 2.1 : 1.6,
          strokeDasharray: isHighlighted ? '7 7' : isAlternative ? '3 5' : undefined,
        }}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="nodrag nopan"
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(id)
            }}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-node backdrop-blur-xl transition-colors ${chipClass}`}
            title={`${tooltip} · нажмите, чтобы изменить переезд`}
            aria-label={`${isAlternative ? `Альтернатива: ${alternativeName || 'вариант'}, переезд` : 'Переезд'}: ${transport.name}, ${formatDuration(duration)}. Открыть параметры`}
          >
            <span aria-hidden="true" className="text-[12px] leading-none">{transport.icon}</span>
            <span className="tnum">{formatDuration(duration)}</span>
            {wait > 0 && (
              <span className="tnum text-amber-300">· ждать {wait} мин</span>
            )}
            {wait === 0 && headway > 0 && (
              <span className="tnum text-ink-dim">· {headway} мин</span>
            )}
            {isFixed && <Lock size={10} className="opacity-70" />}
            {isAlternative && (
              <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-200">
                альт
              </span>
            )}
          </button>
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export const TransitionEdge = memo(TransitionEdgeComponent)
