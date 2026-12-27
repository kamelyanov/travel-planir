import { ChevronRight, Lock } from 'lucide-react'
import { TRANSPORT_TYPES } from '../../constants/themes'
import type { TransitionEdgeData } from '../../types/canvas'
import {
  formatDuration,
  formatTransferTimes,
  getHeadwayMinutes,
  getTravelDurationMinutes,
  getWaitMinutes,
} from '../../utils/timeUtils'

interface TransitionChipProps {
  id: string
  data: TransitionEdgeData
  selected?: boolean
  isMobile?: boolean
}

export function TransitionChip({ id, data, selected = false, isMobile = false }: TransitionChipProps) {
  const { fromRoute, toRoute, legRoute, isLive, isInsertionTarget, currency, onSelect, isAlternative, alternativeName } = data
  const leg = legRoute || fromRoute
  const transport = TRANSPORT_TYPES[leg.transportType || 'walking'] || TRANSPORT_TYPES.walking
  const duration = getTravelDurationMinutes(leg)
  const headway = getHeadwayMinutes(leg)
  const wait = getWaitMinutes(leg)
  const isFixed = leg.fixedField?.includes('travelDuration') || false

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
  ].filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onSelect(id)
      }}
      className={`flex items-center border font-medium shadow-sm transition-colors ${chipClass} ${
        isMobile ? 'min-h-12 w-full gap-2 rounded-2xl px-4 py-2.5 text-xs' : 'min-h-9 gap-1.5 rounded-full px-3 py-1.5 text-[11px]'
      }`}
      title={`${tooltip} · нажмите, чтобы изменить переезд`}
      aria-label={`${isAlternative ? `Альтернатива: ${alternativeName || 'вариант'}, переезд` : 'Переезд'}: ${transport.name}, ${formatDuration(duration)}. Открыть параметры`}
    >
      <span aria-hidden="true" className="flex-shrink-0 text-[14px] leading-none">{transport.icon}</span>
      <span className={`min-w-0 truncate tnum ${isMobile ? 'flex-1 text-left' : 'max-w-[190px] sm:max-w-none'}`}>
        {formatTransferTimes(fromRoute, toRoute)}
      </span>
      {!isMobile && <span className="text-ink-dim">·</span>}
      <span className="flex-shrink-0 tnum">{formatDuration(duration)}</span>
      {isFixed && <Lock size={10} className="flex-shrink-0 opacity-70" />}
      {isAlternative && (
        <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-200">
          альт
        </span>
      )}
      {isMobile && <ChevronRight size={15} className="flex-shrink-0 text-ink-dim" />}
    </button>
  )
}
