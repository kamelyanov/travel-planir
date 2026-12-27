import { Maximize2, Map as MapIcon, Minus, Plus } from 'lucide-react'
import { MiniMap, useReactFlow, useViewport, type FitViewOptions, type Node } from '@xyflow/react'
import type { CheckpointNodeData } from '../../types/canvas'

interface CanvasHudProps {
  fitPadding: NonNullable<FitViewOptions['padding']>
  showMinimap: boolean
  onToggleMinimap: () => void
}

function minimapNodeColor(node: Node): string {
  const data = node.data as Partial<CheckpointNodeData> | undefined
  if (data?.hasConflict) return '#F43F5E'
  if (node.selected) return 'rgb(var(--color-accent))'
  return '#52525B'
}

export function CanvasHud({ fitPadding, showMinimap, onToggleMinimap }: CanvasHudProps) {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const { zoom } = useViewport()

  return (
    <div className="pointer-events-none absolute right-3 bottom-[76px] md:right-5 md:bottom-5 z-20 flex flex-col items-end gap-2 print-hidden">
      {showMinimap && (
        <div className="pointer-events-auto hidden md:block rounded-2xl overflow-hidden shadow-glass">
          <MiniMap
            pannable
            zoomable
            nodeColor={minimapNodeColor}
            nodeStrokeWidth={0}
            nodeBorderRadius={6}
            bgColor="rgb(var(--color-canvas-raised))"
            maskColor="var(--minimap-mask)"
            style={{ width: 196, height: 124 }}
            ariaLabel="Миникарта маршрута"
          />
        </div>
      )}
      <div className="pointer-events-auto hud-pill flex items-center gap-0.5 p-1">
        <button
          type="button"
          onClick={() => zoomOut({ duration: 180 })}
          className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
          title="Уменьшить масштаб"
          aria-label="Уменьшить масштаб"
        >
          <Minus size={14} />
        </button>
        <button
          type="button"
          onClick={() => fitView({ padding: fitPadding, duration: 400, maxZoom: 1 })}
          className="h-10 px-2 min-w-[48px] rounded-xl text-[11px] font-semibold tnum text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
          title="Показать весь маршрут"
          aria-label="Показать весь маршрут"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomIn({ duration: 180 })}
          className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
          title="Увеличить масштаб"
          aria-label="Увеличить масштаб"
        >
          <Plus size={14} />
        </button>
        <span className="w-px h-5 bg-line mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={() => fitView({ padding: fitPadding, duration: 400, maxZoom: 1 })}
          className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
          title="Уместить маршрут"
          aria-label="Уместить маршрут"
        >
          <Maximize2 size={13} />
        </button>
        <button
          type="button"
          onClick={onToggleMinimap}
          className={`h-10 w-10 inline-flex items-center justify-center rounded-xl transition-colors ${
            showMinimap ? 'text-accent bg-accent-soft' : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
          }`}
          title={showMinimap ? 'Скрыть миникарту' : 'Показать миникарту'}
          aria-label={showMinimap ? 'Скрыть миникарту' : 'Показать миникарту'}
          aria-pressed={showMinimap}
        >
          <MapIcon size={13} />
        </button>
      </div>
    </div>
  )
}
