import { useEffect, useRef, useState } from 'react'
import { format, parse } from 'date-fns'
import { ru } from 'date-fns/locale'
import { AlarmClock, ArrowDown, ArrowRight, CalendarPlus, Check, Clock3, Coffee, Copy, MoreHorizontal, Printer, RefreshCw, TriangleAlert, Wallet } from 'lucide-react'
import { formatDuration, getRouteFeasibility, getTimeConflicts, getTripSummary, hasEventTimeError } from '../../utils/timeUtils'
import { useNow } from '../../hooks/useNow'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import { copyTripSummary, exportTripToCalendar, printTripSummary } from '../../lib/exportUtils'
import { scrollToCheckpoint } from '../../lib/scrollTo'

const CURRENCIES = ['₽', '$', '€', '₸', '¥']

function formatShortDate(dateStr) {
  if (!dateStr) return ''
  const parsed = parse(dateStr, 'yyyy-MM-dd', new Date())
  return format(parsed, 'd MMM', { locale: ru })
}

export function TripSummaryCard({ trip, conflictsCount = 0, onRecalculate, onShift, onCurrencyChange }) {
  const [isStuck, setIsStuck] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showShift, setShowShift] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const moreRef = useRef(null)
  const sentinelRef = useRef(null)
  const summary = getTripSummary(trip)
  const direction = trip.calcDirection || 'forward'
  const isBackward = direction === 'backward'
  const hasPreparation = summary.startTime !== summary.leaveTime
  const hasManualEdits = (trip.routes || []).some((route) => (route.fixedField?.length > 0) || route.isLocked)
  const now = useNow()
  const routes = trip.routes || []
  const feasibility = getRouteFeasibility(routes, { direction, now })
  const missingEventTime = hasEventTimeError(routes, direction)
  const conflictRouteIds = getTimeConflicts(routes).map((index) => routes[index]?.id).filter(Boolean)
  const finishRouteId = routes[routes.length - 1]?.id
  const feasibilityRouteId = routes[feasibility.conflictingRouteIndex]?.id || finishRouteId
  const isLate = summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 0
  const isLowBuffer = !isLate && summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 10
  const leaveFlash = useFlashOnChange(summary.leaveTime)
  const startFlash = useFlashOnChange(summary.startTime)
  const arriveFlash = useFlashOnChange(summary.endTime)

  useEffect(() => {
    if (!showMore) return
    const handleClick = (event) => {
      if (moreRef.current && !moreRef.current.contains(event.target)) setShowMore(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [showMore])

  const handleCopy = async () => {
    const ok = await copyTripSummary(trip)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      ([entry]) => setIsStuck(!entry.isIntersecting),
      { rootMargin: '-69px 0px 0px 0px', threshold: 0 }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div ref={sentinelRef} className="h-px" aria-hidden="true" />
      <section className="rounded-card bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white shadow-hero ring-1 ring-white/10 mb-5 p-5 sm:p-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 mb-1">
              Ваш маршрут
            </div>
            <div className="font-medium text-slate-200 truncate text-sm">
              {summary.origin} → {summary.destination}
            </div>
          </div>
          {conflictsCount > 0 && (
            <button
              type="button"
              onClick={() => scrollToCheckpoint(conflictRouteIds[0])}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-200 bg-amber-400/10 border border-amber-300/20 px-2.5 py-1 rounded-full flex-shrink-0 hover:bg-amber-400/20 transition-colors"
              title="Перейти к проблемной точке"
            >
              <TriangleAlert size={12} />
              {conflictsCount}
            </button>
          )}
        </div>

        {feasibility.hasConflict && (
          <div className="mb-4 rounded-inner bg-red-500/15 border border-red-400/40 px-3.5 py-2.5 flex items-start gap-2.5" role="alert">
            <TriangleAlert size={16} className="text-red-300 flex-shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-red-100">
              <strong className="font-semibold text-white">Маршрут не помещается: не хватает {formatDuration(feasibility.shortfallMinutes)}.</strong>{' '}
              {feasibility.reason === 'past'
                ? 'Расчётное время начала сборов уже прошло. Сдвиньте событие позже или сократите пребывание.'
                : feasibility.reason === 'lower-bound'
                  ? 'Расчётное начало сборов раньше 05:00. Сдвиньте событие позже или сократите пребывание.'
                  : 'Не хватает времени до жёсткого дедлайна — проблемная точка отмечена красной рамкой ниже.'}
              <button
                type="button"
                onClick={() => scrollToCheckpoint(feasibilityRouteId)}
                className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-red-200 hover:text-white transition-colors"
              >
                Показать точку
                <ArrowDown size={11} />
              </button>
            </div>
          </div>
        )}

        {missingEventTime && (
          <div className="mb-4 rounded-inner bg-amber-400/10 border border-amber-300/40 px-3.5 py-2.5 flex items-start gap-2.5" role="alert">
            <TriangleAlert size={16} className="text-amber-300 flex-shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-amber-100">
              <p>
                Укажите <strong>время события</strong> в финишной точке ниже — без него расчёт в режиме «К прибытию» отключён.
              </p>
              <button
                type="button"
                onClick={() => scrollToCheckpoint(finishRouteId)}
                className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-200 hover:text-white transition-colors"
              >
                Перейти к финишной точке
                <ArrowDown size={11} />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6 rounded-inner bg-white/[0.035] border border-white/[0.06] px-4 py-5 sm:px-5">
          <div className="flex-1 min-w-0">
            <div className="font-semibold uppercase tracking-widest text-blue-300 text-[11px] mb-1">
              {isBackward && hasPreparation ? 'Начать сборы' : 'Отправление'}
            </div>
            <div className={`font-bold tracking-tight tnum leading-none text-4xl sm:text-5xl w-fit px-1 -ml-1 rounded-lg ${(isBackward && hasPreparation ? startFlash : leaveFlash) ? 'animate-flash-value' : ''}`}>
              {isBackward && hasPreparation ? summary.startTime || '--:--' : summary.leaveTime || '--:--'}
            </div>
            {hasPreparation && (
              <div className="text-[11px] text-blue-200 mt-1.5 tnum">
                Отправление в {summary.leaveTime || '--:--'}
              </div>
            )}
            <div className="text-xs text-slate-400 mt-2 truncate">
              {summary.origin}
              {summary.startDate && ` · ${formatShortDate(summary.startDate)}`}
            </div>
          </div>

          <div className="flex flex-col items-center text-slate-400 flex-shrink-0 gap-1.5">
            <div className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center">
              <ArrowRight size={15} />
            </div>
            {summary.totalMinutes !== null && (
              <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap tnum">
                {formatDuration(summary.totalMinutes)}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 text-right">
            <div className="font-semibold uppercase tracking-widest text-emerald-300 text-[11px] mb-1">
              Прибытие
            </div>
            <div className={`font-bold tracking-tight tnum leading-none text-4xl sm:text-5xl w-fit ml-auto px-1 -mr-1 rounded-lg ${arriveFlash ? 'animate-flash-value' : ''}`}>
              {summary.endTime || '--:--'}
            </div>
            {summary.eventTime && (
              <div className={`text-[11px] mt-1.5 tnum ${isLate ? 'text-red-300 font-semibold' : 'text-emerald-200'}`}>
                Событие: {summary.eventTime}
                {isLate && ` · опоздание на ${formatDuration(-summary.actualArrivalBufferMinutes)}`}
              </div>
            )}
            {summary.eventTime && summary.arrivalBufferMinutes > 0 && !isLate && (
              <div className="text-[10px] text-slate-400 mt-1 tnum leading-relaxed">
                Желаемый запас: {summary.arrivalBufferMinutes} мин · фактически: {summary.actualArrivalBufferMinutes} мин
              </div>
            )}
            <div className="text-xs text-slate-400 mt-2 truncate">
              {summary.destination}
              {summary.endDate && ` · ${formatShortDate(summary.endDate)}`}
            </div>
          </div>
        </div>

        {summary.hasSchedule && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.06] text-slate-300 tnum">
              <Clock3 size={11} className="text-slate-400" />
              В пути {formatDuration(summary.travelMinutes + summary.waitMinutes)}
            </span>
            {summary.eventTime && (isLowBuffer || isLate) && (
            <button
              type="button"
              onClick={() => scrollToCheckpoint(finishRouteId)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full tnum border transition-colors ${
                isLate
                  ? 'bg-red-400/15 text-red-200 border-red-400/40 font-semibold hover:bg-red-400/25'
                  : isLowBuffer
                    ? 'bg-amber-400/15 text-amber-200 border-amber-400/40 font-semibold hover:bg-amber-400/25'
                    : 'bg-slate-800 text-slate-200 border-transparent'
              }`}
              title={isLate ? 'Прибытие позже события — перейти к финишной точке' : 'Фактический запас меньше 10 минут — перейти к финишной точке'}
            >
              {(isLowBuffer || isLate) && <TriangleAlert size={11} className={isLate ? 'text-red-300' : 'text-amber-300'} />}
              {isLate ? `Опоздание на ${formatDuration(-summary.actualArrivalBufferMinutes)}` : `Фактический запас ${summary.actualArrivalBufferMinutes} мин · риск опоздать`}
            </button>
            )}
          </div>
        )}

        {summary.stops?.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] print-hidden">
            {summary.stops.map((stop) => (
              <button
                key={stop.id}
                type="button"
                onClick={() => scrollToCheckpoint(stop.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg tnum transition-colors ${
                  stop.hasConflict
                    ? 'bg-red-400/15 text-red-200 font-semibold hover:bg-red-400/25'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
                title="Перейти к точке"
              >
                <Coffee size={11} className={stop.hasConflict ? 'text-red-300' : 'text-blue-300'} />
                {stop.name}: {stop.hasConflict
                  ? `максимум ${formatDuration(stop.maxStayMinutes)}`
                  : `${formatDuration(stop.stayMinutes)}${stop.maxStayMinutes > stop.stayMinutes ? ` · можно до ${formatDuration(stop.maxStayMinutes)}` : ''}`}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {summary.totalCost > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-300 font-medium">
                <Wallet size={13} className="text-emerald-300" />
                {summary.totalCost} {trip.currency || '₽'}
              </span>
            )}
            {summary.totalCost > 0 && onCurrencyChange && (
              <select
                value={trip.currency || '₽'}
                onChange={(e) => onCurrencyChange(e.target.value)}
                className="px-1.5 py-1 rounded-md text-xs font-medium bg-white/[0.06] border border-white/10 text-slate-300 focus:outline-none"
                title="Валюта поездки"
                aria-label="Валюта поездки"
              >
                {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
              </select>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 print-hidden ml-auto">
            <button
              type="button"
              onClick={() => exportTripToCalendar(trip)}
              disabled={!summary.hasSchedule || missingEventTime}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/[0.06] hover:bg-white/[0.13] disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 transition-colors"
              title="Скачать .ics для календаря с напоминаниями о сборах и выходе"
            >
              <CalendarPlus size={13} />
              В календарь
            </button>
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setShowMore(!showMore)}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-300 bg-white/[0.04] hover:bg-white/[0.1] hover:text-white transition-colors"
                title="Дополнительно"
                aria-label="Дополнительные действия"
                aria-expanded={showMore}
              >
                <MoreHorizontal size={16} />
              </button>
              {showMore && (
                <div className="absolute right-0 bottom-full mb-2 w-44 rounded-inner bg-slate-800 border border-slate-700 shadow-hero py-1 z-30">
                  <button
                    type="button"
                    onClick={() => { handleCopy(); setShowMore(false) }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
                  >
                    {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    {copied ? 'Скопировано' : 'Скопировать сводку'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { printTripSummary(trip); setShowMore(false) }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
                  >
                    <Printer size={12} />
                    Распечатать / PDF
                  </button>
                  {hasManualEdits && !missingEventTime && (
                    <button
                      type="button"
                      onClick={() => { onRecalculate(); setShowMore(false) }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
                    >
                      <RefreshCw size={12} />
                      Пересчитать маршрут
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        {summary.hasSchedule && onShift && !isStuck && (
          <div className="mt-3 print-hidden">
            {!showShift ? (
              <button
                type="button"
                onClick={() => setShowShift(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-slate-800/60 hover:bg-slate-700 text-slate-300 transition-colors"
              >
                <AlarmClock size={12} className="text-slate-400" />
                {isBackward ? 'Событие начинается позже?' : 'Выехали позже или раньше?'}
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 flex-wrap rounded-inner bg-slate-800/60 border border-slate-800 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                  <AlarmClock size={12} className="text-slate-400" />
                  {isBackward ? 'Сдвинуть дедлайн:' : 'Сдвинуть отправление:'}
                </span>
                <div className="flex gap-1">
                  {(isBackward ? [15, 35, 60] : [5, 15, 30, -15]).map((offset) => (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => onShift(offset)}
                      className="px-2 py-1 rounded-md text-[10px] font-semibold bg-slate-700/80 hover:bg-slate-600 text-slate-100 transition-colors"
                    >
                      {offset > 0 ? `+${offset}` : offset} мин
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {!summary.hasSchedule && (
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Clock3 size={12} />
            Заполните даты и время в карточках точек ниже, чтобы увидеть точный расчёт
          </div>
        )}
      </section>

      {isStuck && (
        <div className="fixed top-[68px] inset-x-0 z-20 px-4 print-hidden">
          <div className="max-w-3xl mx-auto rounded-card bg-slate-900/95 backdrop-blur-md text-white shadow-hero ring-1 ring-white/10 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-widest text-slate-400">
                Сводка маршрута
              </div>
              <div className="text-xs font-medium text-slate-200 truncate">
                {summary.origin} → {summary.destination}
              </div>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0 tnum">
              <span className="text-lg font-bold text-blue-300">
                {isBackward && hasPreparation ? summary.startTime || '--:--' : summary.leaveTime || '--:--'}
              </span>
              <ArrowRight size={14} className="text-slate-500" />
              <span className="text-lg font-bold text-emerald-300">
                {summary.endTime || '--:--'}
              </span>
              {conflictsCount > 0 && (
                <button
                  type="button"
                  onClick={() => scrollToCheckpoint(conflictRouteIds[0])}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300 bg-amber-400/10 px-1.5 py-1 rounded-lg hover:bg-amber-400/20 transition-colors"
                  title="Перейти к проблемной точке"
                >
                  <TriangleAlert size={12} />
                  {conflictsCount}
                </button>
              )}
              {hasManualEdits && !missingEventTime && (
                <button
                  type="button"
                  onClick={onRecalculate}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  title="Пересчитать весь маршрут"
                  aria-label="Пересчитать маршрут"
                >
                  <RefreshCw size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
