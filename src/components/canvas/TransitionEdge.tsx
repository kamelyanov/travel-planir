import { memo } from 'react'
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react'
import { useReducedMotion } from 'framer-motion'
import { Lock, Plus } from 'lucide-react'
import { TRANSPORT_TYPES } from '../../constants/themes'
import type { TransitionEdgeType } from '../../types/canvas'
import {
  formatDuration,
  formatTransferTimes,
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
  const reduceMotion = useReducedMotion()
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
  const { fromRoute, toRoute, legRoute, isLive, isInsertionTarget, currency, onSelect, isAlternative, alternativeName, alternativeEdgeRole, onInsertBetween } = data
  const leg = legRoute || fromRoute
  const transport = TRANSPORT_TYPES[leg.transportType || 'walking'] || TRANSPORT_TYPES.walking
  const duration = getTravelDurationMinutes(leg)
  const headway = getHeadwayMinutes(leg)
  const wait = getWaitMinutes(leg)
  const isFixed = leg.fixedField?.includes('travelDuration') || false
  const isHighlighted = selected || isLive || isInsertionTarget

  const strokeColor = selected || isInsertionTarget
    ? 'rgb(var(--color-accent))'
    : isLive
      ? '#10B981'
      : isAlternative
        ? 'rgba(245,158,11,0.75)'
        : 'var(--edge-color)'
  const chipClass = isInsertionTarget
    ? 'border-accent bg-accent text-white shadow-accent-glow scale-105 animate-insertion-pulse'
    : selected
    ? 'border-accent/50 bg-accent-soft text-accent'
    : isLive
      ? 'border-positive/50 bg-positive-soft text-positive'
      : isAlternative
        ? 'border-amber-400/45 bg-amber-500/10 text-amber-200 hover:text-amber-100 hover:border-amber-300/70'
        : 'border-line bg-surface text-ink-muted hover:border-accent/40 hover:text-ink'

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
          stroke={selected || isInsertionTarget ? 'rgb(var(--color-accent) / 0.22)' : 'rgba(16,185,129,0.16)'}
          strokeWidth={isInsertionTarget ? 16 : 10}
          strokeLinecap="round"
          style={{ pointerEvents: 'none' }}
        />
      )}
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        className={isHighlighted ? 'animate-edge-flow' : !isAlternative ? 'animate-edge-calm' : undefined}
        style={{
          stroke: strokeColor,
          strokeWidth: isInsertionTarget ? 3 : selected ? 2.4 : isHighlighted ? 2.1 : 2,
          strokeDasharray: isHighlighted ? '7 7' : isAlternative ? '3 5' : '4 8',
        }}
      />
      {isHighlighted && !reduceMotion && [0, -1.35].map((begin) => (
        <circle key={begin} r={isInsertionTarget ? 4 : 3} fill={strokeColor} className="edge-particle" pointerEvents="none">
          <animateMotion
            path={edgePath}
            dur={`${isInsertionTarget ? 1.35 : 2.7}s`}
            begin={`${begin}s`}
            repeatCount="indefinite"
          />
        </circle>
      ))}
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
          }}
          className="nodrag nopan group/edge"
        >
          {onInsertBetween && !isInsertionTarget && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onInsertBetween()
              }}
              className="absolute left-1/2 -translate-x-1/2 -top-4 hidden [@media(hover:hover)]:group-hover/edge:flex items-center justify-center w-6 h-6 rounded-full border border-accent/60 bg-accent text-white shadow-accent-glow transition-transform hover:scale-110"
              title="Добавить точку между"
              aria-label="Добавить точку между этими карточками"
            >
              <Plus size={13} strokeWidth={2.5} />
            </button>
          )}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(id)
            }}
            className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium shadow-sm transition-colors ${chipClass}`}
            title={`${tooltip} · нажмите, чтобы изменить переезд`}
            aria-label={`${isAlternative ? `Альтернатива: ${alternativeName || 'вариант'}, переезд` : 'Переезд'}: ${transport.name}, ${formatDuration(duration)}. Открыть параметры`}
          >
            {isInsertionTarget ? (
              <>
                <Plus size={13} strokeWidth={2.5} />
                <span>Отпустите, чтобы вставить</span>
              </>
            ) : (
              <>
                <span aria-hidden="true" className="text-[12px] leading-none">{transport.icon}</span>
                <span className="max-w-[190px] truncate tnum sm:max-w-none">{formatTransferTimes(fromRoute, toRoute)}</span>
                <span className="text-ink-dim">·</span>
                <span className="tnum">{formatDuration(duration)}</span>
                {isFixed && <Lock size={10} className="opacity-70" />}
                {isAlternative && (
                  <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-200">
                    альт
                  </span>
                )}
              </>
            )}
          </button>
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export const TransitionEdge = memo(TransitionEdgeComponent)
