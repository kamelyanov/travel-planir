import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Lock, Unlock, Palette, Settings2, Trash2, ChevronDown, ChevronUp, Play, Flag, Plus } from 'lucide-react'
import { CARD_THEMES, POINT_TYPES } from '../../constants/themes'
import { BUFFER_PRESETS } from '../../data/tripTemplates'
import { formatDuration, getActualArrivalBufferMinutes, getPreparationTime, getRouteTimeConflict, previewRouteUpdate } from '../../utils/timeUtils'
import { DurationStepper } from '../ui/DurationStepper'
import { DateTimeField } from '../ui/DateTimeField'
import { Collapsible } from '../ui/Collapsible'
import { ColorPicker } from './ColorPicker'
import { useModalStore } from '../../store/useModalStore'

export function CheckpointCard({
  route,
  routes,
  routeIndex,
  tripId,
  isFirst = false,
  isLast = false,
  hasStartRoute = false,
  hasFinishRoute = false,
  onStartRoute,
  onFinishRoute,
  onDelete,
  onUndoDelete,
  onToggleLock,
  onPinField,
  onUpdate,
  onColorThemeChange,
  onAddRouteBefore,
  onAddRouteAfter,
  hasConflict = false,
  feasibilityConflict = null,
  direction = 'forward',
  isCollapsed = false,
  timingInsight = null,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [isTitleEditing, setIsTitleEditing] = useState(false)
  const [titleValue, setTitleValue] = useState(route.destination.name || '')
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const { showAlert, showConfirm, showToast } = useModalStore()
  const titleInputRef = useRef(null)

  useEffect(() => {
    if (isTitleEditing && titleInputRef.current) {
      titleInputRef.current.focus()
      titleInputRef.current.select()
    }
  }, [isTitleEditing])

  useEffect(() => {
    if (isCollapsed) {
      setIsEditing(false)
      setShowSettings(false)
    }
  }, [isCollapsed])

  useEffect(() => {
    setTitleValue(route.destination.name || '')
  }, [route.destination.name])

  const saveTitle = () => {
    setIsTitleEditing(false)
    const trimmed = titleValue.trim()
    if (trimmed && trimmed !== route.destination.name) {
      onUpdate(tripId, route.id, { destination: { ...route.destination, name: trimmed } })
    } else {
      setTitleValue(route.destination.name || '')
    }
  }

  const isStart = route.pointType === POINT_TYPES.start
  const isFinish = route.pointType === POINT_TYPES.finish
  const theme = route.colorTheme || 'white'
  const themeConfig = CARD_THEMES[theme] || CARD_THEMES.white
  const stayDuration = route.stayDuration || 0
  const actualArrivalBufferMinutes = isFinish ? getActualArrivalBufferMinutes(route) : null
  const isDurationFixed = route.fixedField?.includes('duration') || false
  const remainingMinutes = timingInsight ? timingInsight.maxStayMinutes - stayDuration : null
  const stayLimitLabel = timingInsight
    ? timingInsight.hasConflict
      ? ` · максимум ${formatDuration(timingInsight.maxStayMinutes)}`
      : timingInsight.maxStayMinutes > stayDuration
        ? ` · можно до ${formatDuration(timingInsight.maxStayMinutes)}`
        : ''
    : ''

  const setStayDuration = (value) => {
    onUpdate(tripId, route.id, { stayDuration: Math.max(0, Math.round(value) || 0) })
  }

  const updateDatePart = (field, value) => {
    onUpdate(tripId, route.id, { dates: { ...route.dates, [field]: value } })
  }

  const updateEventPart = (field, value) => {
    onUpdate(tripId, route.id, { [field]: value })
  }

  const isPinned = route.isLocked
  const isArrivalEditable = isPinned
  const isDepartureEditable = isPinned
  const eventTimeError = direction === 'backward' && isFinish && !route.eventTime

  const requestPin = (field, fieldLabel) => {
    showConfirm(
      'Закрепить это время?',
      `Поле «${fieldLabel}» станет доступным для ручного ввода, а остальные точки маршрута пересчитаются от закреплённого времени.`,
      () => {
        onPinField(tripId, route.id, field)
        showToast('Время закреплено — маршрут пересчитан')
      },
      { confirmLabel: 'Закрепить', tone: 'primary' }
    )
  }

  const handlePinnedTimeChange = (field, value) => {
    const updates = { dates: { ...route.dates, [field]: value } }
    const preview = previewRouteUpdate(routes, routeIndex, updates, direction)
    const conflict = getRouteTimeConflict(preview, routeIndex)
    const commit = () => {
      onUpdate(tripId, route.id, updates)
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
        onDelete(tripId, route.id)
        showToast('Точка удалена', onUndoDelete ? { label: 'Отменить', onClick: onUndoDelete } : null, 6000)
      }
    )
  }

  const title = route.destination.name || (isStart ? 'Точка отправления' : isFinish ? 'Пункт назначения' : 'Новая точка')

  return (
    <motion.article
      id={`checkpoint-${route.id}`}
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18 }}
      className={`w-full rounded-card border shadow-card overflow-hidden transition-shadow hover:shadow-card-hover ${
        hasConflict ? 'border-red-500 ring-2 ring-red-500/40' : 'border-ozon-line'
      }`}
      style={{ backgroundColor: themeConfig.card }}
      title={feasibilityConflict?.message || (hasConflict ? 'Конфликт времени: проверьте длительность пребывания или сдвиньте дедлайн' : undefined)}
    >
      <div className="flex items-center gap-2 px-4 py-3">
        {isTitleEditing ? (
          <input
            ref={titleInputRef}
            type="text"
            value={titleValue}
            onChange={(e) => setTitleValue(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveTitle()
              if (e.key === 'Escape') {
                setIsTitleEditing(false)
                setTitleValue(route.destination.name || '')
              }
            }}
            className="text-sm font-semibold flex-1 min-w-0 bg-white border border-ozon-accent rounded-lg outline-none px-2.5 py-1.5 text-ozon-text-primary"
            placeholder="Название точки..."
          />
        ) : (
          <button
            type="button"
            className="flex-1 min-w-0 text-left"
            onClick={() => setIsEditing(!isEditing)}
          >
            <h3 className="text-sm font-semibold truncate text-ozon-text-primary" onDoubleClick={() => setIsTitleEditing(true)}>
              {title}
            </h3>
            <div className="text-[11px] text-ozon-text-secondary mt-0.5">
              {isStart
                ? stayDuration > 0
                  ? `Сборы с ${getPreparationTime(route) || '--:--'} · выход ${route.dates.endTime || '--:--'}`
                  : 'Начало маршрута'
                : isFinish
                  ? 'Фактическое прибытие и время события'
                  : `Пребывание: ${formatDuration(stayDuration)}${stayLimitLabel}`}
            </div>
          </button>
        )}

        <div className="flex items-center gap-1 flex-shrink-0">
          {isFirst && !hasStartRoute && !isStart && (
            <button
              type="button"
              onClick={() => onStartRoute(tripId, route.id)}
              className="p-1.5 rounded-lg text-ozon-text-secondary hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
              title="Сделать стартовой точкой"
            >
              <Play size={13} />
            </button>
          )}
          {isLast && !hasFinishRoute && !isFinish && (
            <button
              type="button"
              onClick={() => onFinishRoute(tripId, route.id)}
              className="p-1.5 rounded-lg text-ozon-text-secondary hover:text-rose-600 hover:bg-rose-50 transition-colors"
              title="Сделать финишной точкой"
            >
              <Flag size={13} />
            </button>
          )}
          {isStart && <Play size={13} className="text-emerald-600 mx-1" />}
          {isFinish && <Flag size={13} className="text-rose-600 mx-1" />}
          <button
            type="button"
            onClick={() => setIsTitleEditing(true)}
            className="hidden sm:block px-2 py-1 rounded-lg text-[10px] font-medium text-ozon-text-secondary hover:bg-white/70 transition-colors"
          >
            Переименовать
          </button>
          <button
            type="button"
            onClick={() => onToggleLock(tripId, route.id)}
            className={route.isLocked
              ? 'inline-flex items-center gap-1 text-[10px] font-semibold text-ozon-accent bg-blue-50 px-2 py-1 rounded-lg'
              : 'inline-flex items-center gap-1 text-[10px] font-semibold text-ozon-text-secondary bg-white/70 border border-ozon-line px-2 py-1 rounded-lg hover:text-ozon-accent hover:border-ozon-accent transition-colors'}
            title={route.isLocked ? 'Снять закрепление времени' : 'Закрепить время'}
            aria-label={route.isLocked ? 'Снять закрепление времени' : 'Закрепить время'}
            aria-pressed={route.isLocked}
          >
            {route.isLocked ? <Lock size={11} /> : <Unlock size={11} />}
            <span className="hidden sm:inline">{route.isLocked ? 'Время закреплено' : 'Закрепить время'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="p-1.5 rounded-lg text-ozon-text-secondary hover:bg-white/70 transition-colors"
            title={isEditing ? 'Свернуть' : 'Редактировать'}
          >
            {isEditing ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      <Collapsible isOpen={isEditing}>
        <div className="px-4 pb-4 pt-3 space-y-3.5 border-t" style={{ borderColor: themeConfig.cardDark }}>
              {feasibilityConflict && (
                <div className="flex items-start gap-2 rounded-inner bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-[11px] font-medium leading-relaxed">
                  <Lock size={13} className="flex-shrink-0 mt-0.5" />
                  {feasibilityConflict.message}
                </div>
              )}

              {!route.isLocked && (
                <p className="text-[11px] leading-relaxed text-ozon-text-secondary">
                  Нажмите на серое расчётное время, чтобы закрепить и изменить его.
                </p>
              )}

              {!isStart && (
                <DateTimeField
                  label={`Прибытие ${isArrivalEditable ? '· закреплено' : '· расчёт'}`}
                  dateValue={route.dates.startDate}
                  timeValue={route.dates.startTime}
                  onDateChange={(value) => updateDatePart('startDate', value)}
                  onTimeChange={(value) => handlePinnedTimeChange('startTime', value)}
                  timeEditable={isArrivalEditable}
                  onTimeClick={isArrivalEditable ? undefined : () => requestPin('arrival', 'Прибытие')}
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
                <div className="-mt-1.5 space-y-1.5">
                  <p className={`text-[11px] leading-relaxed ${
                    timingInsight.hasConflict ? 'text-red-600 font-semibold' : 'text-ozon-text-secondary'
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
                </div>
              )}
              {!isStart && !isFinish && (
                <div className="-mt-1.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-ozon-text-secondary">Добавить время:</span>
                    {[5, 10, 15].map((extra) => (
                      <button
                        key={extra}
                        type="button"
                        onClick={() => setStayDuration(stayDuration + extra)}
                        className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white border border-ozon-line text-ozon-accent hover:border-ozon-accent transition-colors"
                      >
                        +{extra} мин
                      </button>
                    ))}
                  </div>
                  {stayDuration < 5 && (
                    <p className="text-[11px] text-amber-600">
                      {stayDuration === 0
                        ? 'Точка без остановки: следующий участок начинается сразу после прибытия.'
                        : `Очень короткая остановка (${stayDuration} мин) — по плану здесь почти нет времени.`}
                    </p>
                  )}
                </div>
              )}

              {isFinish && (
                <div className={`rounded-inner bg-blue-50/70 border p-3 space-y-3 ${eventTimeError ? 'border-red-300' : 'border-blue-100'}`}>
                  <DateTimeField
                    label="Время события"
                    dateValue={route.eventDate || route.dates.startDate}
                    timeValue={route.eventTime}
                    onDateChange={(value) => updateEventPart('eventDate', value)}
                    onTimeChange={(value) => updateEventPart('eventTime', value)}
                    timeError={eventTimeError}
                    errorMessage={eventTimeError ? 'Укажите время события, чтобы рассчитать маршрут в режиме «К прибытию».' : ''}
                  />
                  <DurationStepper
                    label="Желаемый запас перед событием"
                    value={route.preEventBufferMinutes || 0}
                    onChange={(value) => onUpdate(tripId, route.id, { preEventBufferMinutes: value })}
                    ariaLabel="Запас перед событием в минутах"
                  />
                  <p className="text-[11px] leading-relaxed text-ozon-text-secondary">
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
                        onClick={() => onUpdate(tripId, route.id, { preEventBufferMinutes: preset.minutes })}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition-colors ${
                          (route.preEventBufferMinutes || 0) === preset.minutes
                            ? 'bg-ozon-accent text-white border-ozon-accent'
                            : 'bg-white text-ozon-text-secondary border-ozon-line hover:border-ozon-accent/50'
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
                  label={`Отправление ${isDepartureEditable ? '· закреплено' : '· расчёт'}`}
                  dateValue={route.dates.endDate || route.dates.startDate}
                  timeValue={route.dates.endTime}
                  onDateChange={(value) => updateDatePart('endDate', value)}
                  onTimeChange={(value) => handlePinnedTimeChange('endTime', value)}
                  timeEditable={isDepartureEditable}
                  onTimeClick={isDepartureEditable ? undefined : () => requestPin('departure', 'Отправление')}
                  timeError={feasibilityConflict?.field === 'departure'}
                />
              )}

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
                  onChange={(e) => onUpdate(tripId, route.id, { notes: e.target.value })}
                  placeholder="Адрес, вход, номер платформы..."
                  className="ozon-input resize-none"
                  rows={2}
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
                {!isFirst && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="ozon-btn-ghost text-xs py-2 ml-auto text-red-500 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                    Удалить
                  </button>
                )}
              </div>

              <Collapsible isOpen={showColorPicker}>
                <ColorPicker currentTheme={route.colorTheme} onThemeChange={(color) => onColorThemeChange(tripId, route.id, color)} />
              </Collapsible>

              </div>
              </Collapsible>
            </div>
      </Collapsible>

      <div className="flex gap-2 px-4 pb-4">
        {!isStart && (
          <button
            type="button"
            onClick={() => onAddRouteBefore(tripId, route.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-button text-[11px] font-medium bg-white/70 text-ozon-text-secondary hover:text-ozon-accent border border-ozon-line transition-colors"
          >
            <Plus size={12} />
            Добавить до
          </button>
        )}
        {!isFinish && (
          <button
            type="button"
            onClick={() => onAddRouteAfter(tripId, route.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-button text-[11px] font-medium bg-white/70 text-ozon-text-secondary hover:text-ozon-accent border border-ozon-line transition-colors"
          >
            <Plus size={12} />
            Добавить после
          </button>
        )}
      </div>
    </motion.article>
  )
}
