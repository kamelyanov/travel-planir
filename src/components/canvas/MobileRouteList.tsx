import { Fragment, type ReactNode } from 'react'
import type { CheckpointNodeType, TransitionEdgeType } from '../../types/canvas'
import { CheckpointCard } from './CheckpointNode'
import { TransitionChip } from './TransitionChip'

interface MobileRouteListProps {
  nodes: CheckpointNodeType[]
  edges: TransitionEdgeType[]
  onDismiss: () => void
}

export function MobileRouteList({ nodes, edges, onDismiss }: MobileRouteListProps) {
  const mainNodes = nodes.filter((node) => !node.data.isAlternative && !node.data.isDetached)
  const alternativeNodes = nodes.filter((node) => node.data.isAlternative)
  const detachedNodes = nodes.filter((node) => node.data.isDetached)
  const alternativeIds = [...new Set(alternativeNodes.map((node) => node.data.alternativeId).filter(Boolean))] as string[]

  const renderCard = (node: CheckpointNodeType) => (
    <div
      className="w-full cursor-pointer"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('button, input, textarea, select, a')) return
        node.data.onOpenEditor?.(node.id)
      }}
    >
      <CheckpointCard data={node.data} selected={node.selected} isMobileList />
    </div>
  )

  const renderTransition = (edge: TransitionEdgeType | undefined): ReactNode => {
    if (!edge?.data) return null
    return (
      <div className="relative py-2">
        <span className="absolute bottom-0 left-1/2 top-0 -z-10 w-px -translate-x-1/2 bg-line-strong" aria-hidden="true" />
        <TransitionChip id={edge.id} data={edge.data} selected={edge.selected} isMobile />
      </div>
    )
  }

  return (
    <div
      className="canvas-dots h-full w-full touch-pan-y overflow-y-auto overscroll-contain px-4 pb-40 pt-20"
      onClick={onDismiss}
      aria-label="Маршрут по порядку"
    >
      <div className="mx-auto w-full max-w-[420px]" onClick={(event) => event.stopPropagation()}>
        <section aria-label="Основной маршрут">
          {mainNodes.map((node) => {
            const outgoingEdge = edges.find((edge) => !edge.data?.isAlternative && edge.source === node.id)
            return (
              <Fragment key={node.id}>
                {renderCard(node)}
                {renderTransition(outgoingEdge)}
              </Fragment>
            )
          })}
        </section>

        {alternativeIds.map((alternativeId) => {
          const group = alternativeNodes.filter((node) => node.data.alternativeId === alternativeId)
          const groupEdges = edges.filter((edge) => edge.data?.alternativeId === alternativeId)
          return (
            <section key={alternativeId} className="mt-8" aria-label={`Альтернатива ${group[0]?.data.alternativeName || ''}`}>
              <h2 className="panel-kicker mb-3 px-1">Альтернатива · {group[0]?.data.alternativeName || 'вариант'}</h2>
              {group.map((node, index) => {
                const entryEdge = index === 0
                  ? groupEdges.find((edge) => edge.data?.alternativeEdgeRole === 'alt-fork')
                  : undefined
                const outgoingEdge = groupEdges.find((edge) => edge.source === node.id && edge.data?.alternativeEdgeRole === 'alt-internal')
                const exitEdge = index === group.length - 1
                  ? groupEdges.find((edge) => edge.data?.alternativeEdgeRole === 'alt-join')
                  : undefined
                return (
                  <Fragment key={node.id}>
                    {renderTransition(entryEdge)}
                    {renderCard(node)}
                    {renderTransition(outgoingEdge)}
                    {renderTransition(exitEdge)}
                  </Fragment>
                )
              })}
            </section>
          )
        })}

        {detachedNodes.length > 0 && (
          <section className="mt-8" aria-label="Точки вне маршрута">
            <h2 className="panel-kicker mb-3 px-1">Вне маршрута · {detachedNodes.length}</h2>
            <div className="space-y-3">{detachedNodes.map((node) => <Fragment key={node.id}>{renderCard(node)}</Fragment>)}</div>
          </section>
        )}
      </div>
    </div>
  )
}
