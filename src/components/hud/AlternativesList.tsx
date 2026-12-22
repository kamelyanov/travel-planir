import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, GitBranch, Plus, Trash2 } from 'lucide-react'
import type { Trip } from '../../types'
import {
  pickSuggestedFork,
  resolveAlternatives,
  type ResolvedAlternative,
} from '../../lib/alternatives'
import { scrollToCheckpoint } from '../../lib/scrollTo'
import { formatDuration } from '../../utils/timeUtils'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'

function formatSignedDuration(minutes: number): string {
  const abs = Math.abs(Math.round(minutes))
  return `${minutes > 0 ? '+' : '−'}${formatDuration(abs)}`
}

interface AlternativeCardProps {
  trip: Trip
  resolved: ResolvedAlternative
}

function AlternativeCard({ trip, resolved }: AlternativeCardProps) {
  const { alternative, routes, forkRoute, joinRoute, comparison } = resolved
  const direction = trip.calcDirection || 'forward'
  const isBackward = direction === 'backward'
  const renameAlternative = useTripStore((state) => state.renameAlternative)
  const deleteAlternative = useTripStore((state) => state.deleteAlternative)
  const undoLastDelete = useTripStore((state) => state.undoLastDelete)
  const showToast = useModalStore((state) => state.showToast)
  const [nameValue, setNameValue] = useState(alternative.name)

  useEffect(() => {
    setNameValue(alternative.name)
  }, [alternative.id, alternative.name])

  const saveName = () => {
    const trimmed = nameValue.trim()
    if (!trimmed || trimmed === alternative.name) {
      setNameValue(alternative.name)
      return
    }
    renameAlternative(trip.id, alternative.id, trimmed)
  }

  const handleDelete = () => {
    deleteAlternative(trip.id, alternative.id)
    showToast('Альтернатива удалена', { label: 'Отменить', onClick: undoLastDelete }, 6000)
  }

  const primaryDelta = isBackward ? comparison.departureDeltaMinutes : comparison.arrivalDeltaMinutes
  const primaryLabel = isBackward ? 'Выход' : 'Прибытие'
  const primaryTone = primaryDelta === 0
    ? 'border-line bg-white/[0.04] text-ink-muted'
    : (isBackward ? primaryDelta > 0 : primaryDelta < 0)
      ? 'border-positive/35 bg-positive-soft text-emerald-200'
      : 'border-danger/40 bg-danger-soft text-rose-200'
  const primaryText = primaryDelta === 0
    ? `${primaryLabel} как в основном`
    : `${primaryLabel} ${primaryDelta > 0 ? 'позже' : 'раньше'} на ${formatDuration(Math.abs(primaryDelta))}`

  const routeNames = [
    forkRoute.destination.name || 'Точка',
    ...routes.map((route) => route.destination.name || 'Точка'),
    joinRoute.destination.name || 'Точка',
  ].join(' → ')

  const buffer = comparison.actualArrivalBufferMinutes
  const conflictText = buffer !== null && buffer < 0
    ? `Опоздание ${formatDuration(-buffer)}`
    : comparison.hasConflict
      ? 'Есть конфликт времени'
      : buffer !== null
        ? `Запас ${formatDuration(buffer)}`
        : 'Без конфликтов'

  return (
    <div className="rounded-inner border border-amber-400/25 bg-amber-500/[0.045] px-3 py-2.5 space-y-2">
      <div className="flex items-center gap-2">
        <GitBranch size={12} className="text-amber-300 flex-shrink-0" />
        <input
          type="text"
          value={nameValue}
          onChange={(event) => setNameValue(event.target.value)}
          onBlur={saveName}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') {
              setNameValue(alternative.name)
              event.currentTarget.blur()
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-amber-100 focus:outline-none border-b border-transparent focus:border-amber-300/60 pb-0.5"
          aria-label="Название альтернативы"
        />
        <button
          type="button"
          onClick={handleDelete}
          className="p-1 rounded-md text-ink-muted hover:text-rose-300 hover:bg-danger-soft transition-colors flex-shrink-0"
          title="Удалить альтернативу"
          aria-label={`Удалить альтернативу ${alternative.name}`}
        >
          <Trash2 size={12} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => routes[0] && scrollToCheckpoint(routes[0].id)}
        className="flex w-full items-center gap-1 text-left text-[11px] text-ink-muted hover:text-ink transition-colors min-w-0"
        title="Показать альтернативу на канвасе"
      >
        <span className="truncate">{routeNames}</span>
        <ArrowRight size={11} className="flex-shrink-0 text-ink-dim" />
      </button>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tnum ${primaryTone}`}>
          {primaryText}
        </span>
        {comparison.costDelta !== 0 && (
          <span className={`inline-flex items-center rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium tnum ${
            comparison.costDelta < 0 ? 'text-emerald-200' : 'text-ink-muted'
          }`}>
            {comparison.costDelta > 0 ? '+' : '−'}{Math.abs(comparison.costDelta)} {trip.currency || '₽'}
          </span>
        )}
        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium tnum ${
          comparison.hasConflict
            ? 'border-danger/40 bg-danger-soft text-rose-200'
            : 'border-positive/30 bg-positive-soft text-emerald-200'
        }`}>
          {conflictText}
        </span>
        {comparison.conflictsCount > comparison.mainConflictsCount && (
          <span className="text-[10px] text-rose-300 tnum">
            конфликтов: {comparison.conflictsCount}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] text-ink-dim">
        <span className="tnum">
          {isBackward ? 'Выход' : 'Прибытие'} {isBackward ? comparison.leaveTime : comparison.arrivalTime || '--:--'}
          {comparison.durationDeltaMinutes !== 0 && (
            <> · всего {formatSignedDuration(comparison.durationDeltaMinutes)}</>
          )}
        </span>
        <span className="truncate">потяните стрелку, чтобы перекрепить</span>
      </div>
    </div>
  )
}

interface AlternativesListProps {
  trip: Trip
}

export function AlternativesList({ trip }: AlternativesListProps) {
  const resolvedAlternatives = useMemo(() => resolveAlternatives(trip), [trip])
  const addAlternative = useTripStore((state) => state.addAlternative)
  const showToast = useModalStore((state) => state.showToast)
  const suggestion = useMemo(() => pickSuggestedFork(trip.routes), [trip.routes])

  if (trip.routes.length < 2) return null

  const handleAdd = () => {
    if (!suggestion) return
    const created = addAlternative(trip.id, suggestion.forkRouteId, suggestion.joinRouteId)
    const firstRoute = created?.routes[0]
    if (!created || !firstRoute) return
    scrollToCheckpoint(firstRoute.id)
    showToast(`Альтернатива «${created.name}» добавлена`)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-200/80">
          <GitBranch size={12} />
          Альтернативные пути
          {resolvedAlternatives.length > 0 && (
            <span className="text-ink-dim normal-case tracking-normal">· {resolvedAlternatives.length}</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors"
          title="Добавить альтернативный путь к самому длинному переезду"
        >
          <Plus size={11} />
          Вариант
        </button>
      </div>

      {resolvedAlternatives.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-ink-dim">
          Выберите переезд на канвасе и нажмите «Альтернатива» — или добавьте объезд к самому длинному участку. Затем перекрепите концы стрелок на нужные карточки и сравните разницу.
        </p>
      ) : (
        <div className="space-y-2">
          {resolvedAlternatives.map((resolved) => (
            <AlternativeCard key={resolved.alternative.id} trip={trip} resolved={resolved} />
          ))}
        </div>
      )}
    </div>
  )
}
