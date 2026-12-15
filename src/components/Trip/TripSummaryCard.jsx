import { useEffect, useRef, useState } from 'react'
import { format, parse } from 'date-fns'
import { ru } from 'date-fns/locale'
import { AlarmClock, ArrowRight, CalendarPlus, Check, Clock3, Coffee, Copy, Flag, MoreHorizontal, Play, Printer, RefreshCw, TriangleAlert, Wallet } from 'lucide-react'
import { formatDuration, getRouteFeasibility, getTripSummary, hasEventTimeError } from '../../utils/timeUtils'
import { useNow } from '../../hooks/useNow'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import { copyTripSummary, exportTripToCalendar } from '../../lib/exportUtils'

const CURRENCIES = ['₽', '$', '€', '₸', '¥']

function formatShortDate(dateStr) {
  if (!dateStr) return ''
  const parsed = parse(dateStr, 'yyyy-MM-dd', new Date())
  return format(parsed, 'd MMM', { locale: ru })
}

export function TripSummaryCard({ trip, conflictsCount = 0, onDirectionChange, onRecalculate, onShift, onCurrencyChange }) {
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
  const feasibility = getRouteFeasibility(trip.routes || [], { direction, now })
  const missingEventTime = hasEventTimeError(trip.routes || [], direction)
  const isLate = summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 0
  const shownBufferMinutes = summary.actualArrivalBufferMinutes ?? summary.arrivalBufferMinutes
  const isLowBuffer = !isLate && shownBufferMinutes < 10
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

  const segmentedButtonClass = (active) =>
    `flex items-center gap-1.5 rounded-lg font-semibold transition-all ${
      isStuck ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
    } ${active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-700 hover:text-white'}`

  return (
    <>
      <div ref={sentinelRef} className="h-px" aria-hidden="true" />
      <section className="rounded-card bg-slate-900 text-white shadow-hero mb-5 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 flex-col sm:flex-row sm:mb-5">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 mb-0.5">
              Сводка маршрута
            </div>
            <div className="font-medium text-slate-200 truncate text-sm">
              {summary.origin} → {summary.destination}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div className="inline-flex p-1 rounded-button bg-slate-800 border border-slate-700/80">
              <button type="button" onClick={() => onDirectionChange('backward')} className={segmentedButtonClass(isBackward)}>
                <Flag size={12} />
                К прибытию
              </button>
              <button type="button" onClick={() => onDirectionChange('forward')} className={segmentedButtonClass(!isBackward)}>
                <Play size={12} />
                От отправления
              </button>
            </div>
            {!isStuck && (
              <p className="text-[10px] text-slate-400 mt-1.5 text-right hidden sm:block">
                {isBackward
                  ? 'Знаю, когда нужно быть — подскажу, когда выйти'
                  : 'Знаю, когда выезжаю — подскажу, когда приеду'}
              </p>
            )}
          </div>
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
            </div>
          </div>
        )}

        {missingEventTime && (
          <div className="mb-4 rounded-inner bg-amber-400/10 border border-amber-300/40 px-3.5 py-2.5 flex items-start gap-2.5" role="alert">
            <TriangleAlert size={16} className="text-amber-300 flex-shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-amber-100">
              Укажите <strong>время события</strong> в финишной точке ниже — без него расчёт в режиме «К прибытию» отключён.
            </p>
          </div>
        )}

        <div className="flex items-center gap-3 sm:gap-6">
          <div className="flex-1 min-w-0">
            <div className="font-semibold uppercase tracking-widest text-blue-300 text-[11px] mb-1">
              {isBackward && hasPreparation ? 'Начать сборы' : isBackward ? 'Выйти из дома' : 'Отправление'}
            </div>
            <div className={`font-bold tracking-tight tnum leading-none text-4xl sm:text-5xl w-fit px-1 -ml-1 rounded-lg ${(isBackward && hasPreparation ? startFlash : leaveFlash) ? 'animate-flash-value' : ''}`}>
              {isBackward && hasPreparation ? summary.startTime || '--:--' : summary.leaveTime || '--:--'}
            </div>
            {hasPreparation && (
              <div className="text-[11px] text-blue-200 mt-1.5 tnum">
                Выйти из дома в {summary.leaveTime || '--:--'}
              </div>
            )}
            <div className="text-xs text-slate-400 mt-2 truncate">
              {summary.origin}
              {summary.startDate && ` · ${formatShortDate(summary.startDate)}`}
            </div>
          </div>

          <div className="flex flex-col items-center text-slate-500 flex-shrink-0 px-1">
            <ArrowRight size={20} />
            {summary.totalMinutes !== null && (
              <span className="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap tnum">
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
                Событие: {summary.eventTime} · {isLate ? `опоздание на ${formatDuration(-summary.actualArrivalBufferMinutes)}` : `запас ${shownBufferMinutes} мин`}
              </div>
            )}
            <div className="text-xs text-slate-400 mt-2 truncate">
              {summary.destination}
              {summary.endDate && ` · ${formatShortDate(summary.endDate)}`}
            </div>
          </div>
        </div>

        {summary.hasSchedule && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 tnum">
              <Play size={11} className="text-blue-300" />
              Выйти из дома в {summary.leaveTime || '--:--'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 tnum">
              <Clock3 size={11} className="text-slate-400" />
              В пути {formatDuration(summary.travelMinutes + summary.waitMinutes)}
            </span>
            {summary.eventTime && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg tnum border ${
                isLate
                  ? 'bg-red-400/15 text-red-200 border-red-400/40 font-semibold'
                  : isLowBuffer
                    ? 'bg-amber-400/15 text-amber-200 border-amber-400/40 font-semibold'
                    : 'bg-slate-800 text-slate-200 border-transparent'
              }`}
              title={isLate ? 'Прибытие позже события' : isLowBuffer ? 'Запас меньше 10 минут — высокий риск опоздать' : 'Запас перед событием'}
            >
              {(isLowBuffer || isLate) && <TriangleAlert size={11} className={isLate ? 'text-red-300' : 'text-amber-300'} />}
              {isLate ? `Опоздание на ${formatDuration(-shownBufferMinutes)}` : `Запас ${shownBufferMinutes} мин${isLowBuffer ? ' · риск опоздать' : ''}`}
            </span>
            )}
          </div>
        )}

        {summary.stops?.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] print-hidden">
            {summary.stops.map((stop) => (
              <span
                key={stop.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg tnum ${
                  stop.hasConflict ? 'bg-red-400/15 text-red-200 font-semibold' : 'bg-slate-800 text-slate-200'
                }`}
              >
                <Coffee size={11} className={stop.hasConflict ? 'text-red-300' : 'text-blue-300'} />
                {stop.name}: {stop.hasConflict
                  ? `максимум ${formatDuration(stop.maxStayMinutes)}`
                  : `${formatDuration(stop.stayMinutes)}${stop.maxStayMinutes > stop.stayMinutes ? ` · можно до ${formatDuration(stop.maxStayMinutes)}` : ''}`}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-slate-300">
            {isBackward ? (
              <>
                Режим «К прибытию»: укажите событие и запас в финишной точке — рассчитаем начало сборов и выход.
                {summary.travelMinutes > 0 && (
                  <span className="text-slate-400"> В пути: {formatDuration(summary.travelMinutes)}{summary.waitMinutes > 0 && ` + ожидание ${formatDuration(summary.waitMinutes)}`}. Расписания и запас перед событием учтены.</span>
                )}
              </>
            ) : (
              <>
                Режим «От отправления»: укажите дату и время выезда в первой точке — рассчитаем фактическое прибытие.
                {summary.travelMinutes > 0 && (
                  <span className="text-slate-400"> В пути: {formatDuration(summary.travelMinutes)}{summary.waitMinutes > 0 && ` + ожидание ${formatDuration(summary.waitMinutes)}`}. Отправления округляются до ближайшего рейса.</span>
                )}
              </>
            )}
            {summary.totalCost > 0 && (
              <span className="inline-flex items-center gap-1 text-slate-200 font-medium mt-1 sm:mt-0 sm:ml-1">
                <Wallet size={12} className="text-emerald-300" />
                Бюджет: {summary.totalCost} {trip.currency || '₽'}
              </span>
            )}
          </p>
          <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap print-hidden">
            {conflictsCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-amber-400/10 px-2 py-1 rounded-lg mr-1">
                <TriangleAlert size={12} />
                {conflictsCount} {conflictsCount === 1 ? 'конфликт' : 'конфликта'}
              </span>
            )}
            {summary.totalCost > 0 && onCurrencyChange && (
              <select
                value={trip.currency || '₽'}
                onChange={(e) => onCurrencyChange(e.target.value)}
                className="px-1.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none"
                title="Валюта поездки"
                aria-label="Валюта поездки"
              >
                {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
              </select>
            )}
            <button
              type="button"
              onClick={() => exportTripToCalendar(trip)}
              disabled={!summary.hasSchedule || missingEventTime}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 transition-colors"
              title="Скачать .ics для календаря с напоминаниями о сборах и выходе"
            >
              <CalendarPlus size={12} />
              В календарь
            </button>
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setShowMore(!showMore)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                title="Дополнительно"
                aria-expanded={showMore}
              >
                <MoreHorizontal size={13} />
              </button>
              {showMore && (
                <div className="absolute right-0 bottom-full mb-1.5 w-44 rounded-inner bg-slate-800 border border-slate-700 shadow-hero py-1 z-30">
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
                    onClick={() => { window.print(); setShowMore(false) }}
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
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300 bg-amber-400/10 px-1.5 py-1 rounded-lg" title="Конфликт времени">
                  <TriangleAlert size={12} />
                  {conflictsCount}
                </span>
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
