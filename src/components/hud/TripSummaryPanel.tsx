import { useMemo, useState } from 'react'
import { format, parse } from 'date-fns'
import { ru } from 'date-fns/locale'
import {
  AlarmClock,
  ArrowRight,
  CalendarPlus,
  Check,
  Clock3,
  Coffee,
  Copy,
  Printer,
  RefreshCw,
  Sparkles,
  TriangleAlert,
  Unlink,
  Wallet,
  X,
} from 'lucide-react'
import { useTripStore } from '../../store/useTripStore'
import { useNow } from '../../hooks/useNow'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import { copyTripSummary, exportTripToCalendar, printTripSummary } from '../../lib/exportUtils'
import { scrollToCheckpoint } from '../../lib/scrollTo'
import { getConflictSuggestions } from '../../lib/conflictSuggestions'
import {
  formatDuration,
  getRouteFeasibility,
  getRouteTimingInsights,
  getTimeConflicts,
  getTripSummary,
  hasEventTimeError,
} from '../../utils/timeUtils'
import type { Trip } from '../../types'
import { AlternativesList } from './AlternativesList'

const CURRENCIES = ['₽', '$', '€', '₸', '¥']

function formatShortDate(dateStr: string): string {
  if (!dateStr) return ''
  const parsed = parse(dateStr, 'yyyy-MM-dd', new Date())
  return format(parsed, 'd MMM', { locale: ru })
}

interface TripSummaryPanelProps {
  trip: Trip
  conflictsCount: number
  onClose: () => void
}

export function TripSummaryPanel({ trip, conflictsCount, onClose }: TripSummaryPanelProps) {
  const [copied, setCopied] = useState(false)
  const [showShift, setShowShift] = useState(false)
  const [showConflictOptions, setShowConflictOptions] = useState(false)
  const [dismissedDemoHint, setDismissedDemoHint] = useState(false)
  const reserved = useMemo(() => trip.id, [trip.id])

  const { updateRoute, recalculateTrip, shiftTrip, updateTripCurrency } = useTripStore()
  const now = useNow()

  const summary = getTripSummary(trip)
  const direction = trip.calcDirection || 'forward'
  const isBackward = direction === 'backward'
  const routes = trip.routes || []
  const detachedRoutes = trip.detachedRoutes || []
  const hasPreparation = summary.startTime !== summary.leaveTime
  const hasManualEdits = routes.some((route) => route.fixedField?.length > 0 || route.isLocked)
  const feasibility = getRouteFeasibility(routes, { direction, now })
  const missingEventTime = hasEventTimeError(routes, direction)
  const conflicts = getTimeConflicts(routes)
  const conflictRouteIds = conflicts.map((index) => routes[index]?.id).filter(Boolean) as string[]
  const finishRouteId = routes[routes.length - 1]?.id
  const feasibilityRouteId = routes[feasibility.conflictingRouteIndex]?.id || finishRouteId
  const timingInsights = getRouteTimingInsights(routes)
  const hasDeadlineConflict = conflictRouteIds.some(
    (id) => timingInsights[routes.findIndex((route) => route.id === id)]?.hasConflict
  )
  const suggestions = conflicts.length > 0 ? getConflictSuggestions(routes, timingInsights, direction) : null
  const isLate = summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 0
  const isLowBuffer = !isLate && summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 10
  const leaveFlash = useFlashOnChange(summary.leaveTime)
  const startFlash = useFlashOnChange(summary.startTime)
  const arriveFlash = useFlashOnChange(summary.endTime)
  const isDemoTrip = trip.isDemo || (trip.title || '').startsWith('Демо:')
  const shiftOffsets = isBackward ? [15, 35, 60] : [5, 15, 30, -15]

  const handleCopy = async () => {
    const ok = await copyTripSummary(trip)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <section
      key={reserved}
      className="glass-panel flex max-h-[calc(100dvh-168px)] w-[min(372px,calc(100vw-24px))] flex-col overflow-hidden animate-sheet-up"
      aria-label="Сводка маршрута"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 border-b border-line">
        <div className="min-w-0">
          <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-dim mb-1">
            Сводка маршрута
          </div>
          <div className="truncate text-sm font-medium text-ink">
            {summary.origin} → {summary.destination}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {conflictsCount > 0 && (
            <button
              type="button"
              onClick={() => scrollToCheckpoint(conflictRouteIds[0])}
              className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-soft px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-warning/20 transition-colors"
              title="Перейти к проблемной точке"
            >
              <TriangleAlert size={11} />
              {conflictsCount}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-white/[0.06] transition-colors"
            aria-label="Свернуть сводку"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
        {feasibility.hasConflict && (
          <div className="rounded-inner border border-danger/40 bg-danger-soft px-3 py-2.5" role="alert">
            <div className="flex items-start gap-2 text-xs leading-relaxed text-rose-100">
              <TriangleAlert size={14} className="text-rose-300 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold text-white">
                  Маршрут не помещается: не хватает {formatDuration(feasibility.shortfallMinutes)}.
                </strong>{' '}
                {feasibility.reason === 'past'
                  ? 'Расчётное время начала сборов уже прошло. Сдвиньте событие позже или сократите пребывание.'
                  : feasibility.reason === 'lower-bound'
                    ? 'Расчётное начало сборов раньше 05:00. Сдвиньте событие позже или сократите пребывание.'
                    : 'Не хватает времени до жёсткого дедлайна — проблемная точка отмечена на канвасе.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => scrollToCheckpoint(feasibilityRouteId)}
              className="mt-1.5 ml-6 flex items-center gap-1 text-[11px] font-semibold text-rose-200 hover:text-white transition-colors"
            >
              Показать точку
              <ArrowRight size={11} />
            </button>
          </div>
        )}

        {missingEventTime && (
          <div className="rounded-inner border border-warning/40 bg-warning-soft px-3 py-2.5" role="alert">
            <div className="flex items-start gap-2 text-xs leading-relaxed text-amber-100">
              <TriangleAlert size={14} className="text-amber-300 flex-shrink-0 mt-0.5" />
              <p>
                Укажите <strong>время события</strong> в финишной точке — без него расчёт в режиме «К прибытию» отключён.
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToCheckpoint(finishRouteId)}
              className="mt-1.5 ml-6 flex items-center gap-1 text-[11px] font-semibold text-amber-200 hover:text-white transition-colors"
            >
              Перейти к финишной точке
              <ArrowRight size={11} />
            </button>
          </div>
        )}

        {suggestions && (
          <div className="rounded-inner border border-warning/35 bg-warning-soft px-3 py-2.5">
            <button
              type="button"
              onClick={() => scrollToCheckpoint(suggestions.conflictRouteId)}
              className="block text-left text-xs font-semibold text-amber-100 hover:underline underline-offset-2"
              title="Перейти к проблемной точке"
            >
              {hasDeadlineConflict ? `К опозданию ведёт: ${suggestions.conflictRouteName}` : `Конфликт: ${suggestions.conflictRouteName}`}
            </button>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-100/80">
              Опоздание — {formatDuration(suggestions.shortfallMinutes)}.{suggestions.stayFix ? ' Можно исправить одним нажатием:' : ''}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.stayFix && (
                <button
                  type="button"
                  onClick={() => updateRoute(trip.id, suggestions.stayFix!.routeId, { stayDuration: suggestions.stayFix!.newStayMinutes })}
                  className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-canvas hover:bg-amber-400 transition-colors"
                >
                  Сократить «{suggestions.stayFix.routeName}» на {suggestions.stayFix.reductionMinutes} мин
                  {suggestions.stayFix.fullyResolves ? '' : ' (частично)'}
                </button>
              )}
              {suggestions.stayFix && !showConflictOptions && (
                <button
                  type="button"
                  onClick={() => setShowConflictOptions(true)}
                  className="rounded-lg border border-line-strong bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink transition-colors"
                >
                  Ещё варианты
                </button>
              )}
              {(!suggestions.stayFix || showConflictOptions) && (
                <button
                  type="button"
                  onClick={() => shiftTrip(trip.id, suggestions.anchorShiftMinutes)}
                  className="rounded-lg border border-warning/40 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-amber-100 hover:border-warning transition-colors"
                >
                  {direction === 'backward'
                    ? `Перенести дедлайн на ${suggestions.anchorShiftMinutes} мин позже`
                    : `Выехать на ${Math.abs(suggestions.anchorShiftMinutes)} мин раньше`}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-inner border border-line bg-white/[0.03] px-3 py-4">
          <div className="min-w-0">
            <div className="mb-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-blue-300">
              {isBackward && hasPreparation ? 'Начать сборы' : 'Отправление'}
            </div>
            <div className={`w-fit rounded-lg text-3xl font-semibold leading-none tracking-tight tnum ${(isBackward && hasPreparation ? startFlash : leaveFlash) ? 'animate-flash-value' : ''}`}>
              {isBackward && hasPreparation ? summary.startTime || '--:--' : summary.leaveTime || '--:--'}
            </div>
            {hasPreparation && (
              <div className="mt-1.5 text-[10px] text-blue-200 tnum">Отправление в {summary.leaveTime || '--:--'}</div>
            )}
            <div className="mt-1.5 truncate text-[11px] text-ink-muted">
              {summary.origin}
              {summary.startDate && ` · ${formatShortDate(summary.startDate)}`}
            </div>
          </div>

          <div className="flex flex-col items-center gap-1 text-ink-dim flex-shrink-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white/[0.04]">
              <ArrowRight size={13} />
            </div>
            {summary.totalMinutes !== null && (
              <span className="whitespace-nowrap text-[10px] font-medium tnum">{formatDuration(summary.totalMinutes)}</span>
            )}
          </div>

          <div className="min-w-0 text-right">
            <div className="mb-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-emerald-300">Прибытие</div>
            <div className={`ml-auto w-fit rounded-lg text-3xl font-semibold leading-none tracking-tight tnum ${arriveFlash ? 'animate-flash-value' : ''}`}>
              {summary.endTime || '--:--'}
            </div>
            {summary.eventTime && (
              <div className={`mt-1.5 text-[10px] tnum ${isLate ? 'font-semibold text-rose-300' : 'text-emerald-200'}`}>
                Событие: {summary.eventTime}
                {isLate && ` · опоздание на ${formatDuration(-summary.actualArrivalBufferMinutes!)}`}
              </div>
            )}
            {summary.eventTime && summary.arrivalBufferMinutes > 0 && !isLate && (
              <div className="mt-1 text-[10px] leading-relaxed text-ink-dim tnum">
                Желаемый запас: {summary.arrivalBufferMinutes} мин · фактически: {summary.actualArrivalBufferMinutes} мин
              </div>
            )}
            <div className="mt-1.5 truncate text-[11px] text-ink-muted">
              {summary.destination}
              {summary.endDate && ` · ${formatShortDate(summary.endDate)}`}
            </div>
          </div>
        </div>

        {summary.hasSchedule ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-2.5 py-1 text-ink-muted tnum">
              <Clock3 size={11} />
              В пути {formatDuration(summary.travelMinutes + summary.waitMinutes)}
            </span>
            {summary.eventTime && (isLowBuffer || isLate) && (
              <button
                type="button"
                onClick={() => scrollToCheckpoint(finishRouteId)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold tnum transition-colors ${
                  isLate
                    ? 'border-danger/40 bg-danger-soft text-rose-200 hover:bg-danger/25'
                    : 'border-warning/40 bg-warning-soft text-amber-200 hover:bg-warning/20'
                }`}
                title={isLate ? 'Прибытие позже события' : 'Фактический запас меньше 10 минут'}
              >
                <TriangleAlert size={11} />
                {isLate
                  ? `Опоздание на ${formatDuration(-summary.actualArrivalBufferMinutes!)}`
                  : `Запас ${summary.actualArrivalBufferMinutes} мин · риск опоздать`}
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] text-ink-dim">
            <Clock3 size={12} />
            Заполните даты и время в точках маршрута, чтобы увидеть точный расчёт
          </div>
        )}

        {summary.stops.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {summary.stops.map((stop) => (
              <button
                key={stop.id}
                type="button"
                onClick={() => scrollToCheckpoint(stop.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] tnum transition-colors ${
                  stop.hasConflict
                    ? 'bg-danger-soft font-semibold text-rose-200 hover:bg-danger/25'
                    : 'bg-white/[0.04] text-ink-muted hover:bg-white/[0.08] hover:text-ink'
                }`}
                title="Перейти к точке"
              >
                <Coffee size={11} className={stop.hasConflict ? 'text-rose-300' : 'text-blue-300'} />
                {stop.name}: {stop.hasConflict
                  ? `максимум ${formatDuration(stop.maxStayMinutes)}`
                  : `${formatDuration(stop.stayMinutes)}${stop.maxStayMinutes !== null && stop.maxStayMinutes > stop.stayMinutes ? ` · можно до ${formatDuration(stop.maxStayMinutes)}` : ''}`}
              </button>
            ))}
          </div>
        )}

        <AlternativesList trip={trip} />

        {detachedRoutes.length > 0 && (
          <div className="rounded-inner border border-sky-400/20 bg-sky-500/[0.05] px-3 py-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-200/80">
              <Unlink size={11} />
              Вне маршрута · {detachedRoutes.length}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {detachedRoutes.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => scrollToCheckpoint(route.id)}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-dashed border-sky-400/30 bg-white/[0.03] px-2 py-1 text-[11px] text-sky-100/90 hover:border-sky-300/60 hover:bg-sky-500/10 transition-colors"
                  title="Показать карточку на канвасе — соедините её порт с маршрутом, чтобы вставить обратно"
                >
                  <Unlink size={10} className="flex-shrink-0 text-sky-300" />
                  <span className="truncate">{route.destination.name || 'Без названия'}</span>
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-sky-100/60">
              Это точки, у которых удалена связь. Они не участвуют в расчёте, пока вы не вставите их обратно.
            </p>
          </div>
        )}

        {summary.hasSchedule && (
          <div>
            {!showShift ? (
              <button
                type="button"
                onClick={() => setShowShift(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink hover:border-line-strong transition-colors"
              >
                <AlarmClock size={12} />
                {isBackward ? 'Событие начинается позже?' : 'Выехали позже или раньше?'}
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-inner border border-line bg-white/[0.03] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <AlarmClock size={12} />
                  {isBackward ? 'Сдвинуть дедлайн:' : 'Сдвинуть отправление:'}
                </span>
                <div className="flex gap-1">
                  {shiftOffsets.map((offset) => (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => shiftTrip(trip.id, offset)}
                      className="rounded-md bg-white/[0.07] px-2 py-1 text-[10px] font-semibold text-ink hover:bg-accent hover:text-white transition-colors tnum"
                    >
                      {offset > 0 ? `+${offset}` : offset}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowShift(false)}
                    className="rounded-md px-1.5 py-1 text-[10px] text-ink-dim hover:text-ink transition-colors"
                    aria-label="Скрыть сдвиг"
                  >
                    <X size={11} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {isDemoTrip && !dismissedDemoHint && (
          <div className="rounded-inner border border-accent/25 bg-accent-soft px-3 py-2.5">
            <div className="flex items-start gap-2">
              <Sparkles size={14} className="mt-0.5 flex-shrink-0 text-accent" />
              <div className="min-w-0 flex-1 text-[11px] leading-relaxed text-blue-100/90">
                <strong className="mb-1 block font-semibold text-ink">Это демо-маршрут — попробуйте механики</strong>
                <ul className="space-y-1">
                  <li><span className="font-semibold text-ink">Закрепление:</span> «Кофейня» закреплена — снимите замок на её узле или измените время в инспекторе.</li>
                  <li><span className="font-semibold text-ink">Пересчёт:</span> поменяйте пребывание или время события — остальные точки пересчитаются сами.</li>
                  <li><span className="font-semibold text-ink">Канвас:</span> перетаскивайте точки, соединяйте порты, чтобы изменить порядок; клик по стрелке открывает переезд.</li>
                  <li><span className="font-semibold text-ink">Альтернативы:</span> у выбранной стрелки нажмите «Альтернатива», перекрепите её концы на другие карточки и сравните разницу в сводке.</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => setDismissedDemoHint(true)}
                className="flex-shrink-0 text-ink-muted hover:text-ink"
                aria-label="Закрыть подсказку"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-line px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {summary.totalCost > 0 && (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                  <Wallet size={13} className="text-emerald-300" />
                  {summary.totalCost} {trip.currency || '₽'}
                </span>
                <select
                  value={trip.currency || '₽'}
                  onChange={(e) => updateTripCurrency(trip.id, e.target.value)}
                  className="rounded-md border border-line bg-white/[0.05] px-1.5 py-1 text-xs font-medium text-ink-muted focus:outline-none"
                  title="Валюта поездки"
                  aria-label="Валюта поездки"
                >
                  {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                </select>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => exportTripToCalendar(trip)}
            disabled={!summary.hasSchedule || missingEventTime}
            className="ozon-btn-secondary ml-auto text-xs px-3 py-2 disabled:opacity-40"
            title="Скачать .ics для календаря с напоминаниями о сборах и выходе"
          >
            <CalendarPlus size={13} />
            В календарь
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2 py-2 text-[11px] font-medium text-ink-muted hover:text-ink hover:border-line-strong transition-colors"
            title="Скопировать текстовую сводку"
          >
            {copied ? <Check size={12} className="text-positive" /> : <Copy size={12} />}
            {copied ? 'Скопировано' : 'Сводка'}
          </button>
          <button
            type="button"
            onClick={() => printTripSummary(trip)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2 py-2 text-[11px] font-medium text-ink-muted hover:text-ink hover:border-line-strong transition-colors"
            title="Распечатать или сохранить PDF"
          >
            <Printer size={12} />
            Печать / PDF
          </button>
          {hasManualEdits && !missingEventTime && (
            <button
              type="button"
              onClick={() => recalculateTrip(trip.id)}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 py-2 text-[11px] font-medium text-ink-muted hover:text-accent hover:border-line-accent transition-colors"
              title="Пересчитать весь маршрут"
              aria-label="Пересчитать маршрут"
            >
              <RefreshCw size={12} />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
