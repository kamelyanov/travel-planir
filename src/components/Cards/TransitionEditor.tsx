import { useEffect, useState } from 'react'
import { GitBranch, Lock, Navigation, Plus, Smile, TrainFront, Wallet } from 'lucide-react'
import { TRANSPORT_TYPES, TRANSITION_EMOJIS, TRANSPORT_KEYS } from '../../constants/themes'
import { COST_CATEGORY_LABELS, type CostCategory, type Route, type RouteUpdates, type TransportType } from '../../types'
import { formatDuration, getHeadwayMinutes, normalizeTravelDuration } from '../../utils/timeUtils'
import { buildMapsDirectionsUrl } from '../../lib/navLinks'
import { fetchNearestDepartures, getScheduleApiKey, type ScheduleDeparture } from '../../lib/yandexSchedule'
import { useTripStore } from '../../store/useTripStore'
import { DurationStepper } from '../ui/DurationStepper'
import { Collapsible } from '../ui/Collapsible'
import { TimeInput } from '../ui/TimeInput'

export type TransitionLegKind = 'main' | 'alt-entry' | 'alt-internal' | 'alt-exit'

interface TransitionEditorProps {
  tripId: string
  fromRoute: Route
  toRoute: Route
  currency: string
  alternativeId?: string
  alternativeName?: string
  legKind?: TransitionLegKind
  onRouteCreated?: (routeId: string) => void
}

export function TransitionEditor({
  tripId,
  fromRoute,
  toRoute,
  currency,
  alternativeId,
  alternativeName,
  legKind = 'main',
  onRouteCreated,
}: TransitionEditorProps) {
  const [showEmojis, setShowEmojis] = useState(false)
  const [departures, setDepartures] = useState<ScheduleDeparture[]>([])
  const {
    updateRoute,
    addRoute,
    updateAlternativeRoute,
    updateAlternativeEntryLeg,
    addAlternativeRoute,
  } = useTripStore()

  const isAlternative = legKind !== 'main' && Boolean(alternativeId)
  const updateLeg = (updates: RouteUpdates) => {
    if (!isAlternative || !alternativeId) {
      updateRoute(tripId, fromRoute.id, updates)
      return
    }
    if (legKind === 'alt-entry') {
      updateAlternativeEntryLeg(tripId, alternativeId, updates)
      return
    }
    updateAlternativeRoute(tripId, alternativeId, fromRoute.id, updates)
  }

  const transportKey = fromRoute.transportType || 'walking'
  const transport = TRANSPORT_TYPES[transportKey] || TRANSPORT_TYPES.walking
  const duration = normalizeTravelDuration(fromRoute.travelDuration, 0)
  const headwayMinutes = getHeadwayMinutes(fromRoute)
  const waitMinutes = headwayMinutes > 0 ? fromRoute.waitMinutes || 0 : 0
  const notes = fromRoute.details || ''

  const fromName = fromRoute.destination.name || 'Точка'
  const toName = toRoute.destination.name || 'Точка'

  const canFetchSchedule = legKind === 'main'
    && !isAlternative
    && Boolean(getScheduleApiKey())
    && transportKey !== 'walking'
    && fromRoute.destination.name.trim().length > 1
    && toRoute.destination.name.trim().length > 1

  useEffect(() => {
    setDepartures([])
    if (!canFetchSchedule) return
    let cancelled = false
    fetchNearestDepartures(fromRoute.destination.name, toRoute.destination.name)
      .then((result) => {
        if (!cancelled) setDepartures(result)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [canFetchSchedule, fromRoute.destination.name, toRoute.destination.name])

  const scheduleExample = (() => {
    if (!headwayMinutes) return ''
    const [hours, minutes] = (fromRoute.scheduleAnchorTime || '00:00').split(':').map(Number)
    const first = hours * 60 + minutes
    const times = [0, 1, 2].map((step) => {
      const total = (first + step * headwayMinutes) % 1440
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
    })
    return times.join(', ')
  })()

  const setDuration = (value: number) => {
    updateLeg({ travelDuration: Math.max(0, Math.round(value) || 0) })
  }

  const handleAddBetween = () => {
    const created = !isAlternative || !alternativeId
      ? addRoute(tripId, {}, toRoute.id, 'before')
      : legKind === 'alt-entry' || legKind === 'alt-internal'
        ? addAlternativeRoute(tripId, alternativeId, {}, toRoute.id, 'before')
        : addAlternativeRoute(tripId, alternativeId, {}, fromRoute.id, 'after')
    if (created) onRouteCreated?.(created.id)
  }

  return (
    <div className="space-y-4">
      {isAlternative && (
        <div className="flex items-start gap-2 rounded-inner border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-100">
          <GitBranch size={13} className="mt-0.5 flex-shrink-0 text-amber-300" />
          <div>
            <div className="font-semibold text-amber-200">Альтернатива «{alternativeName || 'вариант'}»</div>
            <div className="text-amber-100/75">
              Потяните конец стрелки на другую карточку, чтобы перекрепить ветку. Разница с основным путём — в сводке.
            </div>
          </div>
        </div>
      )}
      <div>
        <div className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
          {isAlternative ? 'Альтернативный переезд' : 'Переезд'} · {fromRoute.dates.endTime || '--:--'} → {toRoute.dates.startTime || '--:--'}
        </div>
        <div className="text-sm font-medium text-ink leading-snug">
          {fromName}
          <span className="text-ink-dim"> → </span>
          {toName}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-line tnum">
            <span aria-hidden="true">{transport.icon}</span>
            {transport.name}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-line tnum">
            {formatDuration(duration)}
          </span>
          {headwayMinutes > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-line tnum">
              каждые {headwayMinutes} мин
            </span>
          )}
          {waitMinutes > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-warning-soft border border-warning/30 text-amber-200 tnum">
              ждать {waitMinutes} мин
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 p-3 rounded-inner bg-white/[0.03] border border-line">
        {(() => {
          const directionsUrl = buildMapsDirectionsUrl(fromRoute, toRoute)
          if (!directionsUrl) return null
          return (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-ink hover:text-accent hover:border-line-accent transition-colors"
            >
              <Navigation size={12} />
              Открыть в навигаторе
            </a>
          )
        })()}
        {canFetchSchedule && departures.length > 0 && (
          <div className="rounded-lg border border-line bg-white/[0.03] px-2.5 py-2">
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
              <TrainFront size={11} />
              Ближайшие рейсы
            </div>
            <div className="space-y-1">
              {departures.map((departure) => (
                <div key={`${departure.departure}-${departure.threadTitle}`} className="flex items-center gap-2 text-[11px] text-ink-muted tnum">
                  <span className="text-ink font-semibold">{departure.departure}</span>
                  {departure.arrival && <span>→ {departure.arrival}</span>}
                  <span className="truncate">{departure.threadTitle}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {canFetchSchedule && departures.length === 0 && (
          <p className="text-[10px] text-ink-dim">Рейсы по API Яндекс.Расписаний не найдены — ориентируйтесь на интервал отправлений.</p>
        )}
        <div>
          <label className="ozon-label" htmlFor="transition-transport">Тип транспорта</label>
          <select
            id="transition-transport"
            value={transportKey}
            onChange={(e) => updateLeg({ transportType: e.target.value as TransportType })}
            className="ozon-input py-2"
          >
            {TRANSPORT_KEYS.map((key) => (
              <option key={key} value={key} className="bg-surface text-ink">
                {TRANSPORT_TYPES[key].icon} {TRANSPORT_TYPES[key].name}
              </option>
            ))}
          </select>
        </div>

        <DurationStepper
          label="Время в пути"
          hint={fromRoute.fixedField?.includes('travelDuration') ? '· закреплено' : ''}
          value={duration}
          onChange={setDuration}
        />

        <div className="grid sm:grid-cols-2 gap-3">
          <DurationStepper
            label="Транспорт ходит каждые"
            value={headwayMinutes}
            onChange={(value) => updateLeg({ headwayMinutes: value })}
            step={5}
            ariaLabel="Интервал движения в минутах"
          />
          <div>
            <label className="ozon-label" htmlFor="transition-anchor">Время первого отправления</label>
            <TimeInput
              id="transition-anchor"
              value={fromRoute.scheduleAnchorTime || '00:00'}
              onValueChange={(value) => updateLeg({ scheduleAnchorTime: value })}
              placeholder="чч:мм"
              className="ozon-input"
            />
          </div>
        </div>
        <p className="text-[11px] text-ink-muted leading-relaxed">
          {headwayMinutes > 0
            ? `Отправления: ${scheduleExample}… · ожидание ${waitMinutes} мин. Интервал 0 отключает расписание.`
            : 'Без расписания: транспорт отправляется сразу после готовности.'}
        </p>

        <div>
          <label className="ozon-label" htmlFor="transition-cost">Стоимость переезда ({currency})</label>
          <div className="relative">
            <Wallet size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              id="transition-cost"
              type="number"
              min="0"
              step="1"
              value={fromRoute.cost || 0}
              onChange={(e) => updateLeg({ cost: Math.max(0, Number(e.target.value) || 0) })}
              className="ozon-input pl-8"
              placeholder="0"
            />
          </div>
          <select
            value={fromRoute.costCategory || 'transport'}
            onChange={(e) => updateLeg({ costCategory: e.target.value as CostCategory })}
            className="ozon-input mt-1.5 py-1.5 text-xs"
            title="Категория расхода"
            aria-label="Категория расхода"
          >
            {Object.entries(COST_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key} className="bg-surface text-ink">{label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-start gap-1.5">
        <textarea
          value={notes}
          onChange={(e) => updateLeg({ details: e.target.value })}
          placeholder="Номер рейса, перрон, заметки о переезде..."
          className="flex-1 text-xs py-2 px-2.5 bg-surface-raised border border-line rounded-inner resize-none focus:outline-none focus:border-accent text-ink placeholder:text-ink-dim"
          rows={2}
          aria-label="Заметки о переезде"
        />
        <button
          type="button"
          onClick={() => setShowEmojis(!showEmojis)}
          className="p-2 rounded-lg bg-white/[0.04] border border-line hover:bg-white/[0.08] transition-colors"
          title="Добавить эмодзи"
          aria-label="Добавить эмодзи"
        >
          <Smile size={14} className="text-ink-muted" />
        </button>
      </div>

      <Collapsible isOpen={showEmojis} duration={0.16}>
        <div className="grid grid-cols-8 gap-0.5 p-1.5 bg-white/[0.03] border border-line rounded-inner">
          {TRANSITION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => updateLeg({ details: notes + emoji })}
              className="w-7 h-7 flex items-center justify-center text-sm hover:bg-white/[0.08] rounded-md transition-colors"
            >
              {emoji}
            </button>
          ))}
        </div>
      </Collapsible>

      {fromRoute.fixedField?.includes('travelDuration') && (
        <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          <Lock size={11} />
          Длительность переезда закреплена вручную.
        </p>
      )}

      <button
        type="button"
        onClick={handleAddBetween}
        className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-button text-[11px] font-medium bg-white/[0.03] text-ink-muted hover:text-accent border border-dashed border-line-strong hover:border-line-accent transition-colors"
      >
        <Plus size={12} />
        Добавить точку между
      </button>
    </div>
  )
}
