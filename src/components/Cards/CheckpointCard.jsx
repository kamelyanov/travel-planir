import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Lock, Unlock, Palette, Trash2, ChevronDown, ChevronUp, Play, Flag, Plus } from 'lucide-react'
import { CARD_THEMES, POINT_TYPES } from '../../constants/themes'
import { BUFFER_PRESETS } from '../../data/tripTemplates'
import { formatDuration } from '../../utils/timeUtils'
import { DurationStepper } from '../ui/DurationStepper'
import { ColorPicker } from './ColorPicker'
import { useModalStore } from '../../store/useModalStore'

export function CheckpointCard({
  route,
  tripId,
  isFirst = false,
  isLast = false,
  hasStartRoute = false,
  hasFinishRoute = false,
  onStartRoute,
  onFinishRoute,
  onDelete,
  onToggleLock,
  onUpdate,
  onColorThemeChange,
  onAddRouteBefore,
  onAddRouteAfter,
  hasConflict = false,
  isCollapsed = false,
  timingInsight = null,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [isTitleEditing, setIsTitleEditing] = useState(false)
  const [titleValue, setTitleValue] = useState(route.destination.name || '')
  const [showColorPicker, setShowColorPicker] = useState(false)
  const { showAlert } = useModalStore()
  const titleInputRef = useRef(null)

  useEffect(() => {
    if (isTitleEditing && titleInputRef.current) {
      titleInputRef.current.focus()
      titleInputRef.current.select()
    }
  }, [isTitleEditing])

  useEffect(() => {
    if (isCollapsed) setIsEditing(false)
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
  const theme = hasConflict ? 'red' : (route.colorTheme || 'white')
  const themeConfig = CARD_THEMES[theme] || CARD_THEMES.white
  const stayDuration = route.stayDuration || 0
  const isDurationFixed = route.fixedField?.includes('duration') || false
  const remainingMinutes = timingInsight ? timingInsight.maxStayMinutes - stayDuration : null

  const setStayDuration = (value) => {
    onUpdate(tripId, route.id, { stayDuration: Math.max(0, Math.round(value) || 0) })
  }

  const updateDatePart = (field, value) => {
    onUpdate(tripId, route.id, { dates: { ...route.dates, [field]: value } })
  }

  const updateEventPart = (field, value) => {
    onUpdate(tripId, route.id, { [field]: value })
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
        hasConflict ? 'border-red-300' : 'border-ozon-line'
      }`}
      style={{ backgroundColor: themeConfig.card }}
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
                  ? `Сборы с ${route.dates.startTime || '--:--'} · выход ${route.dates.endTime || '--:--'}`
                  : 'Начало маршрута'
                : isFinish
                  ? 'Фактическое прибытие и время события'
                  : `Пребывание: ${formatDuration(stayDuration)}`}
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
          {route.isLocked && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ozon-accent bg-blue-50 px-2 py-1 rounded-lg">
              <Lock size={10} />
              Зафиксирована
            </span>
          )}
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

      <AnimatePresence initial={false}>
        {isEditing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-3 space-y-3.5 border-t" style={{ borderColor: themeConfig.cardDark }}>
              {!isStart && (
                <div>
                  <label className="ozon-label">Прибытие {route.fixedField?.includes('arrival') && '· закреплено'}</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={route.dates.startDate || ''}
                      onChange={(e) => updateDatePart('startDate', e.target.value)}
                      className="ozon-input"
                    />
                    <input
                      type="time"
                      value={route.dates.startTime || ''}
                      onChange={(e) => updateDatePart('startTime', e.target.value)}
                      className="ozon-input font-semibold"
                    />
                  </div>
                </div>
              )}

              {!isFinish && (
                <DurationStepper
                  label={isStart ? 'Сборы / время дома' : 'Длительность пребывания'}
                  hint={isDurationFixed ? '· закреплена' : ''}
                  value={stayDuration}
                  onChange={setStayDuration}
                />
              )}
              {!isFinish && timingInsight && (
                <p className={`text-[11px] leading-relaxed -mt-1.5 ${
                  timingInsight.hasConflict ? 'text-red-600 font-semibold' : 'text-ozon-text-secondary'
                }`}>
                  {timingInsight.hasConflict
                    ? `Не хватает ${formatDuration(Math.abs(remainingMinutes))} до жёсткого дедлайна. Можно провести максимум ${formatDuration(timingInsight.maxStayMinutes)}.`
                    : `До жёсткого дедлайна можно провести ${formatDuration(timingInsight.maxStayMinutes)} · запас ${formatDuration(remainingMinutes)}.`}
                </p>
              )}
              {!isStart && !isFinish && (
                <div className="-mt-1.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-ozon-text-secondary">Буфер на пересадку:</span>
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
                        ? 'Пересадка без запаса: следующий участок начинается сразу после прибытия.'
                        : `Короткая пересадка (${stayDuration} мин) — на стыковку может не хватить времени.`}
                    </p>
                  )}
                </div>
              )}

              {isFinish && (
                <div className="rounded-inner bg-blue-50/70 border border-blue-100 p-3 space-y-3">
                  <div>
                    <label className="ozon-label">Время события (например, вылет)</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={route.eventDate || route.dates.startDate || ''}
                        onChange={(e) => updateEventPart('eventDate', e.target.value)}
                        className="ozon-input"
                      />
                      <input
                        type="time"
                        value={route.eventTime || ''}
                        onChange={(e) => updateEventPart('eventTime', e.target.value)}
                        className="ozon-input font-semibold"
                      />
                    </div>
                  </div>
                  <DurationStepper
                    label="Запас на регистрацию / контроль"
                    value={route.preEventBufferMinutes || 0}
                    onChange={(value) => onUpdate(tripId, route.id, { preEventBufferMinutes: value })}
                    ariaLabel="Запас перед событием в минутах"
                  />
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
                <div>
                  <label className="ozon-label">Отправление {route.fixedField?.includes('departure') && '· закреплено'}</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={route.dates.endDate || route.dates.startDate || ''}
                      onChange={(e) => updateDatePart('endDate', e.target.value)}
                      className="ozon-input"
                    />
                    <input
                      type="time"
                      value={route.dates.endTime || ''}
                      onChange={(e) => updateDatePart('endTime', e.target.value)}
                      className="ozon-input font-semibold"
                    />
                  </div>
                </div>
              )}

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
                  onClick={() => onToggleLock(tripId, route.id)}
                  className={route.isLocked ? 'ozon-btn-secondary text-xs py-2' : 'ozon-btn-ghost text-xs py-2'}
                >
                  {route.isLocked ? <Lock size={14} /> : <Unlock size={14} />}
                  {route.isLocked ? 'Закреплена' : 'Закрепить время'}
                </button>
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
                    onClick={() => {
                      if (route.isLocked) {
                        showAlert('Точка закреплена', 'Снимите закрепление, чтобы удалить точку.')
                        return
                      }
                      onDelete(tripId, route.id)
                    }}
                    className="ozon-btn-ghost text-xs py-2 ml-auto text-red-500 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                    Удалить
                  </button>
                )}
              </div>

              <AnimatePresence initial={false}>
                {showColorPicker && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <ColorPicker currentTheme={route.colorTheme} onThemeChange={(color) => onColorThemeChange(tripId, route.id, color)} />
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex gap-2 pt-2 border-t border-ozon-line/70">
                {!isStart && (
                  <button
                    type="button"
                    onClick={() => onAddRouteBefore(tripId, route.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-button text-[11px] font-medium bg-white/70 text-ozon-text-secondary hover:text-ozon-accent border border-ozon-line transition-colors"
                  >
                    <Plus size={12} />
                    Точка до
                  </button>
                )}
                {!isFinish && (
                  <button
                    type="button"
                    onClick={() => onAddRouteAfter(tripId, route.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-button text-[11px] font-medium bg-white/70 text-ozon-text-secondary hover:text-ozon-accent border border-ozon-line transition-colors"
                  >
                    <Plus size={12} />
                    Точка после
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
