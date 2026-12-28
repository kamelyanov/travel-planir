import { useEffect, useState } from 'react'
import { Flag, GitBranch, Lock, Palette, Play, Settings2, Trash2, Unlink, Unlock } from 'lucide-react'
import { CARD_THEMES, POINT_TYPES } from '../../constants/themes'
import { BUFFER_PRESETS } from '../../data/tripTemplates'
import type { CalcDirection, ColorTheme, FixedField, Route, RouteTimingInsightOrNull, RouteUpdates } from '../../types'
import {
  formatDuration,
  getActualArrivalBufferMinutes,
  getPreparationTime,
  getRouteTimeConflict,
  previewRouteUpdate,
} from '../../utils/timeUtils'
import { useModalStore } from '../../store/useModalStore'
import { useTripStore } from '../../store/useTripStore'
import { DateTimeField } from '../ui/DateTimeField'
import { DurationStepper } from '../ui/DurationStepper'
import { Collapsible } from '../ui/Collapsible'
import { ColorPicker } from './ColorPicker'
import { TimeDistributor } from './TimeDistributor'
import type { FeasibilityConflictInfo } from '../../lib/routeStatus'

interface CheckpointEditorProps {
  tripId: string
  route: Route
  routes: Route[]
  routeIndex: number
  direction: CalcDirection
  timingInsight: RouteTimingInsightOrNull
  feasibilityConflict: FeasibilityConflictInfo | null
  alternativeId?: string
  alternativeName?: string
  alternativeRouteIndex?: number
  isDetached?: boolean
}

export function CheckpointEditor({
  tripId,
  route,
  routes,
  routeIndex,
  direction,
  timingInsight,
  feasibilityConflict,
  alternativeId,
  alternativeName,
  alternativeRouteIndex,
  isDetached = false,
}: CheckpointEditorProps) {
  const [titleValue, setTitleValue] = useState(route.destination.name || '')
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const { showAlert, showConfirm, showToast } = useModalStore()
  const {
    updateRoute,
    changeRouteTime,
    deleteRoute,
    toggleRouteLock,
    pinRouteField,
    setPointType,
    setRouteColorTheme,
    undoLastDelete,
    updateAlternativeRoute,
    deleteAlternativeRoute,
    toggleAlternativeRouteLock,
    pinAlternativeRouteField,
  } = useTripStore()

  const isAlternative = Boolean(alternativeId)
  const update = (routeId: string, updates: RouteUpdates) => {
    if (alternativeId) updateAlternativeRoute(tripId, alternativeId, routeId, updates)
    else updateRoute(tripId, routeId, updates)
  }
  const toggleLock = (routeId: string) => {
    if (alternativeId) toggleAlternativeRouteLock(tripId, alternativeId, routeId)
    else toggleRouteLock(tripId, routeId)
  }
  const pinField = (routeId: string, field: FixedField) => {
    if (alternativeId) pinAlternativeRouteField(tripId, alternativeId, routeId, field)
    else pinRouteField(tripId, routeId, field)
  }
  const setColor = (routeId: string, color: ColorTheme) => {
    if (alternativeId) updateAlternativeRoute(tripId, alternativeId, routeId, { colorTheme: color })
    else setRouteColorTheme(tripId, routeId, color)
  }

  useEffect(() => {
    setTitleValue(route.destination.name || '')
  }, [route.id, route.destination.name])

  const isStart = !isDetached && route.pointType === POINT_TYPES.start
  const isFinish = !isDetached && route.pointType === POINT_TYPES.finish
  const isFirst = !isDetached && routeIndex === 0
  const isLast = !isDetached && routeIndex === routes.length - 1
  const hasStartRoute = routes.some((r) => r.pointType === POINT_TYPES.start)
  const hasFinishRoute = routes.some((r) => r.pointType === POINT_TYPES.finish)
  const themeConfig = CARD_THEMES[route.colorTheme || 'white'] || CARD_THEMES.white
  const stayDuration = route.stayDuration || 0
  const actualArrivalBufferMinutes = isFinish ? getActualArrivalBufferMinutes(route) : null
  const isDurationFixed = route.fixedField?.includes('duration') || false
  const remainingMinutes = timingInsight ? timingInsight.maxStayMinutes - stayDuration : 0
  const eventTimeError = direction === 'backward' && isFinish && !route.eventTime

  const title = route.destination.name || (isStart ? 'Точка отправления' : isFinish ? 'Пункт назначения' : 'Новая точка')
  const canDelete = !isFirst || isAlternative || isDetached

  const saveTitle = () => {
    const trimmed = titleValue.trim()
    if (trimmed && trimmed !== route.destination.name) {
      update(route.id, { destination: { ...route.destination, name: trimmed } })
    } else {
      setTitleValue(route.destination.name || '')
    }
  }

  const setStayDuration = (value: number) => {
    update(route.id, { stayDuration: Math.max(0, Math.round(value) || 0) })
  }

  const updateDatePart = (field: keyof Route['dates'], value: string) => {
    update(route.id, { dates: { ...route.dates, [field]: value } })
  }

  const updateEventDate = (value: string) => {
    update(route.id, { eventDate: value, acceptedLatenessMinutes: 0 })
  }

  const updateEventTime = (value: string) => {
    const result = changeRouteTime(tripId, route.id, 'eventTime', value)
    if (result.switchedTo === 'backward') showToast('Время считается от финиша')
  }

  const requestPin = (field: FixedField, fieldLabel: string) => {
    showConfirm(
      'Закрепить это время?',
      `Поле «${fieldLabel}» станет доступным для ручного ввода, а остальные точки маршрута пересчитаются от закреплённого времени.`,
      () => {
        pinField(route.id, field)
        showToast('Время закреплено — маршрут пересчитан')
      },
      { confirmLabel: 'Закрепить', tone: 'primary' }
    )
  }

  const handlePinnedTimeChange = (field: 'startTime' | 'endTime', value: string) => {
    const updates = { dates: { ...route.dates, [field]: value } }
    const preview = previewRouteUpdate(routes, routeIndex, updates, direction)
    const conflict = getRouteTimeConflict(preview, routeIndex)
    const commit = () => {
      changeRouteTime(tripId, route.id, field, value)
      showToast('Время закреплено — маршрут пересчитан')
    }
    if (!conflict) {
      commit()
      return
    }
    const fieldLabel = conflict.field === 'arrival' ? 'прибытие' : 'отправление'
    showConfirm(
      'Закрепить конфликтующее время?',
      `Это ${fieldLabel} на ${conflict.deficitMinutes} мин раньше, чем позволяет маршрут. Всё равно закрепить?`,
      commit,
      { confirmLabel: 'Всё равно закрепить', tone: 'danger' }
    )
  }

  const handleDelete = () => {
    if (route.isLocked) {
      showAlert('Точка закреплена', 'Снимите закрепление, чтобы удалить точку.')
      return
    }
    showConfirm(
      'Удалить точку маршрута?',
      `Точка «${title}» будет удалена. После удаления можно нажать «Отменить» в уведомлении.`,
      () => {
        if (alternativeId) deleteAlternativeRoute(tripId, alternativeId, route.id)
        else deleteRoute(tripId, route.id)
        showToast(
          alternativeId ? 'Точка альтернативы удалена' : 'Точка удалена',
          { label: 'Отменить', onClick: undoLastDelete },
          6000
        )
      }
    )
  }

  return (
    <div className="space-y-4">
      {isDetached && (
        <div className="flex items-start gap-2 rounded-inner border border-sky-400/25 bg-sky-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-sky-100">
          <Unlink size={13} className="mt-0.5 flex-shrink-0 text-sky-300" />
          <div>
            <div className="font-semibold text-sky-200">Карточка вне маршрута</div>
            <div className="text-sky-100/75">
              Соедините порт карточки со стрелкой от нужной точки маршрута (или от карточки к следующей точке), чтобы вставить её обратно.
            </div>
          </div>
        </div>
      )}
      {isAlternative && (
        <div className="flex items-start gap-2 rounded-inner border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-100">
          <GitBranch size={13} className="mt-0.5 flex-shrink-0 text-amber-300" />
          <div>
            <div className="font-semibold text-amber-200">Альтернатива «{alternativeName || 'вариант'}»</div>
            <div className="text-amber-100/75">
              Потяните конец стрелки на другую карточку, чтобы перекрепить ветку. Сравнение с основным путём — в сводке.
            </div>
          </div>
        </div>
      )}
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
            {isAlternative
              ? <GitBranch size={11} className="text-amber-300" />
              : isDetached
                ? <Unlink size={11} className="text-sky-300" />
                : isStart ? <Play size={11} className="text-positive" /> : isFinish ? <Flag size={11} className="text-rose-300" /> : null}
            {isAlternative
              ? `Альтернатива · точка ${(alternativeRouteIndex ?? 0) + 1}`
              : isDetached
                ? 'Вне маршрута'
                : `${isStart ? 'Старт' : isFinish ? 'Финиш' : 'Остановка'} · точка ${routeIndex + 1}`}
          </div>
          <input
            type="text"
            value={titleValue}
            onChange={(e) => setTitleValue(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur()
              }
              if (e.key === 'Escape') {
                setTitleValue(route.destination.name || '')
                e.currentTarget.blur()
              }
            }}
            className="w-full bg-transparent text-lg font-medium text-ink placeholder:text-ink-dim focus:outline-none border-b border-transparent focus:border-accent pb-1"
            placeholder="Название точки..."
            aria-label="Название точки"
          />
        </div>
        <button
          type="button"
          onClick={() => toggleLock(route.id)}
          className={route.isLocked
            ? 'mt-5 inline-flex items-center gap-1 text-[10px] font-semibold text-accent bg-accent-soft px-2 py-1.5 rounded-lg'
            : 'mt-5 inline-flex items-center gap-1 text-[10px] font-semibold text-ink-muted bg-white/[0.04] border border-line px-2 py-1.5 rounded-lg hover:text-accent hover:border-line-accent transition-colors'}
          title={route.isLocked ? 'Снять закрепление времени' : 'Закрепить время'}
          aria-label={route.isLocked ? 'Снять закрепление времени' : 'Закрепить время'}
          aria-pressed={route.isLocked}
        >
          {route.isLocked ? <Lock size={12} /> : <Unlock size={12} />}
          {route.isLocked ? 'Закреплено' : 'Закрепить'}
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={handleDelete}
            className="mt-5 inline-flex items-center justify-center rounded-lg border border-danger/30 bg-danger-soft p-2 text-rose-200 hover:bg-danger/25 transition-colors flex-shrink-0"
            title="Удалить точку"
            aria-label={`Удалить точку ${title}`}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {!isFirst && !isStart && (
        <p className="text-[11px] leading-relaxed text-ink-muted">
          {isStart
            ? stayDuration > 0
              ? `Сборы с ${getPreparationTime(route) || '--:--'} · выход ${route.dates.endTime || '--:--'}`
              : 'Начало маршрута'
            : isFinish
              ? 'Фактическое прибытие и время события'
              : `Пребывание: ${formatDuration(stayDuration)}${timingInsight
                ? timingInsight.hasConflict
                  ? ` · максимум ${formatDuration(timingInsight.maxStayMinutes)}`
                  : timingInsight.maxStayMinutes > stayDuration
                    ? ` · можно до ${formatDuration(timingInsight.maxStayMinutes)}`
                    : ''
                : ''}`}
        </p>
      )}

      {feasibilityConflict && (
        <div className="flex items-start gap-2 rounded-inner bg-danger-soft border border-danger/40 text-rose-200 px-3 py-2 text-[11px] font-medium leading-relaxed" role="alert">
          <Lock size={13} className="flex-shrink-0 mt-0.5" />
          {feasibilityConflict.message}
        </div>
      )}

      {!route.isLocked && (
        <p className="text-[11px] leading-relaxed text-ink-muted">
          Нажмите на серое расчётное время, чтобы закрепить и изменить его.
        </p>
      )}

      {!isStart && (
        <DateTimeField
          label={`Прибытие ${route.isLocked ? '· закреплено' : '· расчёт'}`}
          dateValue={route.dates.startDate}
          timeValue={route.dates.startTime}
          onDateChange={(value) => updateDatePart('startDate', value)}
          onTimeChange={(value) => handlePinnedTimeChange('startTime', value)}
          timeEditable={route.isLocked}
          onTimeClick={route.isLocked ? undefined : () => requestPin('arrival', 'Прибытие')}
          timeError={feasibilityConflict?.field === 'arrival'}
        />
      )}

      {!isFinish && (
        <DurationStepper
          label={isStart ? 'Время сборов' : 'Длительность пребывания'}
          hint={isDurationFixed ? '· закреплена' : ''}
          value={stayDuration}
          onChange={setStayDuration}
        />
      )}

      {!isFinish && timingInsight && !feasibilityConflict && (!isStart || timingInsight.hasConflict) && (
        <div className="space-y-1.5">
          <p className={`text-[11px] leading-relaxed ${
            timingInsight.hasConflict ? 'text-rose-300 font-semibold' : 'text-ink-muted'
          }`}>
            {timingInsight.hasConflict
              ? `Не хватает ${formatDuration(Math.abs(remainingMinutes))} до жёсткого дедлайна. Можно провести максимум ${formatDuration(timingInsight.maxStayMinutes)}.`
              : timingInsight.maxStayMinutes > stayDuration
                ? `Можно провести до ${formatDuration(timingInsight.maxStayMinutes)} · свободный запас ${formatDuration(remainingMinutes)}.`
                : direction === 'backward'
                  ? 'Столько времени получается при текущем отправлении. Выйдете раньше — времени здесь будет больше.'
                  : 'Впритык к дедлайну, без свободного запаса.'}
          </p>
          {timingInsight.maxStayMinutes !== stayDuration && (
            <button
              type="button"
              onClick={() => setStayDuration(timingInsight.maxStayMinutes)}
              className="ozon-btn-secondary text-[11px] py-1.5 px-2.5"
            >
              Поставить максимум · {formatDuration(timingInsight.maxStayMinutes)}
            </button>
          )}
          {timingInsight.hasConflict && Math.abs(remainingMinutes) > 0 && (
            <TimeDistributor
              tripId={tripId}
              routes={routes}
              mode="deficit"
              targetMinutes={Math.abs(remainingMinutes)}
            />
          )}
          {!timingInsight.hasConflict && timingInsight.maxStayMinutes > stayDuration && remainingMinutes > 0 && (
            <TimeDistributor
              tripId={tripId}
              routes={routes}
              mode="surplus"
              targetMinutes={remainingMinutes}
            />
          )}
        </div>
      )}

      {!isStart && !isFinish && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] text-ink-muted">Добавить время:</span>
            {[5, 10, 15].map((extra) => (
              <button
                key={extra}
                type="button"
                onClick={() => setStayDuration(stayDuration + extra)}
                className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/[0.05] border border-line text-accent hover:border-line-accent transition-colors"
              >
                +{extra} мин
              </button>
            ))}
          </div>
          {stayDuration < 5 && (
            <p className="text-[11px] text-warning">
              {stayDuration === 0
                ? 'Точка без остановки: следующий участок начинается сразу после прибытия.'
                : `Очень короткая остановка (${stayDuration} мин) — по плану здесь почти нет времени.`}
            </p>
          )}
        </div>
      )}

      {isFinish && (
        <div className={`rounded-inner bg-accent-soft/60 border p-3 space-y-3 ${eventTimeError ? 'border-danger/50' : 'border-line-accent/40'}`}>
          <DateTimeField
            label="Время события"
            dateValue={route.eventDate || route.dates.startDate}
            timeValue={route.eventTime}
            onDateChange={(value) => updateEventDate(value)}
            onTimeChange={(value) => updateEventTime(value)}
            timeError={eventTimeError}
            errorMessage={eventTimeError ? 'Укажите время события, чтобы рассчитать маршрут в режиме «К прибытию».' : ''}
          />
          <DurationStepper
            label="Желаемый запас перед событием"
            value={route.preEventBufferMinutes || 0}
            onChange={(value) => update(route.id, { preEventBufferMinutes: value })}
            ariaLabel="Запас перед событием в минутах"
          />
          <p className="text-[11px] leading-relaxed text-ink-muted">
            Желаемый запас не меняет расчёт маршрута.
            {actualArrivalBufferMinutes !== null && (actualArrivalBufferMinutes < 0
              ? ` Опоздание на ${formatDuration(-actualArrivalBufferMinutes)}.`
              : ` Фактически перед событием: ${formatDuration(actualArrivalBufferMinutes)}.`)}
          </p>
          <div className="flex gap-1.5 flex-wrap">
            {BUFFER_PRESETS.map((preset) => (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => update(route.id, { preEventBufferMinutes: preset.minutes })}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-colors ${
                  (route.preEventBufferMinutes || 0) === preset.minutes
                    ? 'bg-accent text-white border-accent'
                    : 'bg-white/[0.04] text-ink-muted border-line hover:border-line-accent'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!isFinish && (
        <DateTimeField
          label={`Отправление ${route.isLocked ? '· закреплено' : '· расчёт'}`}
          dateValue={route.dates.endDate || route.dates.startDate}
          timeValue={route.dates.endTime}
          onDateChange={(value) => updateDatePart('endDate', value)}
          onTimeChange={(value) => handlePinnedTimeChange('endTime', value)}
          timeEditable={route.isLocked}
          onTimeClick={route.isLocked ? undefined : () => requestPin('departure', 'Отправление')}
          timeError={feasibilityConflict?.field === 'departure'}
        />
      )}

      <div className="flex flex-wrap gap-1.5">
        {!isAlternative && !isDetached && isFirst && !hasStartRoute && !isStart && (
          <button
            type="button"
            onClick={() => setPointType(tripId, route.id, POINT_TYPES.start)}
            className="ozon-btn-ghost text-xs py-2"
          >
            <Play size={13} className="text-positive" />
            Сделать стартом
          </button>
        )}
        {!isAlternative && !isDetached && isLast && !hasFinishRoute && !isFinish && (
          <button
            type="button"
            onClick={() => setPointType(tripId, route.id, POINT_TYPES.finish)}
            className="ozon-btn-ghost text-xs py-2"
          >
            <Flag size={13} className="text-rose-300" />
            Сделать финишем
          </button>
        )}
        {!isAlternative && !isDetached && !isStart && !isFinish && (hasStartRoute || hasFinishRoute) && isFirst && (
          <button
            type="button"
            onClick={() => setPointType(tripId, route.id, POINT_TYPES.start)}
            className="ozon-btn-ghost text-xs py-2"
          >
            <Play size={13} className="text-positive" />
            Сделать стартом
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowSettings(!showSettings)}
        className="ozon-btn-ghost text-xs py-2"
        aria-expanded={showSettings}
      >
        <Settings2 size={14} />
        Настройки точки
      </button>

      <Collapsible isOpen={showSettings}>
        <div className="space-y-3.5">
          <div>
            <label className="ozon-label">Заметки</label>
            <textarea
              value={route.notes || ''}
              onChange={(e) => update(route.id, { notes: e.target.value })}
              placeholder="Адрес, вход, номер платформы..."
              className="ozon-input resize-none"
              rows={3}
              style={{ backgroundColor: themeConfig.notes }}
            />
          </div>

          <div className="flex items-center gap-1.5 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => setShowColorPicker(!showColorPicker)}
              className="ozon-btn-ghost text-xs py-2"
            >
              <Palette size={14} />
              Цвет
            </button>
          </div>

          <Collapsible isOpen={showColorPicker}>
            <ColorPicker
              currentTheme={route.colorTheme}
              onThemeChange={(color) => setColor(route.id, color)}
            />
          </Collapsible>
        </div>
      </Collapsible>
    </div>
  )
}
