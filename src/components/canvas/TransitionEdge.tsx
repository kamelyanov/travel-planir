import { memo } from 'react'
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react'
import { useReducedMotion } from 'framer-motion'
import { Plus } from 'lucide-react'
import type { TransitionEdgeType } from '../../types/canvas'
import { TransitionChip } from './TransitionChip'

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
  const { isLive, isInsertionTarget, isAlternative, onInsertBetween } = data
  const isHighlighted = selected || isLive || isInsertionTarget

  const strokeColor = selected || isInsertionTarget
    ? 'rgb(var(--color-accent))'
    : isLive
      ? '#10B981'
      : isAlternative
        ? 'rgba(245,158,11,0.75)'
        : 'var(--edge-color)'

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
          <TransitionChip id={id} data={data} selected={selected} />
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export const TransitionEdge = memo(TransitionEdgeComponent)
