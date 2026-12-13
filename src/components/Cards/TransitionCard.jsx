import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, ChevronUp, Lock, Smile, Wallet, Minus, Plus } from 'lucide-react'
import { TRANSPORT_TYPES, TRANSITION_EMOJIS } from '../../constants/themes'
import { formatDuration, getHeadwayMinutes, normalizeTravelDuration } from '../../utils/timeUtils'
import { DurationStepper } from '../ui/DurationStepper'

export function TransitionCard({
  fromRoute,
  toRoute,
  tripId,
  onUpdate,
  currency = '₽',
  isTravelDurationFixed = false,
  isCollapsed = false,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [showEmojis, setShowEmojis] = useState(false)

  useEffect(() => {
    if (isCollapsed) setIsEditing(false)
  }, [isCollapsed])

  const transportKey = fromRoute.transportType || 'walking'
  const transport = TRANSPORT_TYPES[transportKey] || TRANSPORT_TYPES.walking
  const duration = normalizeTravelDuration(fromRoute.travelDuration, 0)
  const headwayMinutes = getHeadwayMinutes(fromRoute)
  const waitMinutes = getHeadwayMinutes(fromRoute) > 0 ? fromRoute.waitMinutes || 0 : 0
  const notes = fromRoute.details || ''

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

  const setDuration = (value) => {
    onUpdate(tripId, fromRoute.id, { travelDuration: Math.max(0, Math.round(value) || 0) })
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.16 }}
      className="w-full rounded-inner bg-white/70 border border-ozon-line/80 overflow-hidden"
    >
      <div className="flex items-center gap-2 pl-3 pr-2 py-1.5">
        <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: transport.gradient }} />
        <span className="text-[11px] font-medium text-ozon-text-secondary whitespace-nowrap">
          {transport.name}
        </span>
        <span className="text-[10px] text-ozon-text-secondary tnum hidden sm:inline">
          {fromRoute.dates.endTime || '--:--'} → {toRoute.dates.startTime || '--:--'}
          {headwayMinutes > 0 && ` · каждые ${headwayMinutes} мин`}
          {waitMinutes > 0 && ` · ждать ${waitMinutes} мин`}
          {fromRoute.cost > 0 && ` · ${fromRoute.cost} ${currency}`}
        </span>

        <div className="ml-auto flex items-center gap-1">
          {isTravelDurationFixed && <Lock size={11} className="text-ozon-text-secondary mr-0.5" />}
          <button
            type="button"
            onClick={() => setDuration(duration - 15)}
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-ozon-card-gray text-ozon-text-secondary transition-colors"
            title="Минус 15 минут"
          >
            <Minus size={12} />
          </button>
          <input
            type="number"
            min="0"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-12 text-center text-[11px] font-semibold tnum py-1 px-1 bg-white border border-ozon-line rounded-md focus:outline-none focus:border-ozon-accent"
            aria-label="Время в пути в минутах"
          />
          <button
            type="button"
            onClick={() => setDuration(duration + 15)}
            className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-ozon-card-gray text-ozon-text-secondary transition-colors"
            title="Плюс 15 минут"
          >
            <Plus size={12} />
          </button>
          <span className="text-[10px] text-ozon-text-secondary hidden sm:inline w-14 truncate" title={formatDuration(duration)}>
            {formatDuration(duration)}
          </span>
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="p-1.5 rounded-md text-ozon-text-secondary hover:bg-ozon-card-gray transition-colors ml-0.5"
            title="Сменить транспорт и заметки"
          >
            {isEditing ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isEditing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden border-t border-ozon-line/70 bg-white"
          >
            <div className="p-3 space-y-4">
              <div className="grid sm:grid-cols-2 gap-3 p-3 rounded-inner bg-ozon-card-gray/70">
                <DurationStepper
                  label="Транспорт ходит каждые"
                  value={headwayMinutes}
                  onChange={(value) => onUpdate(tripId, fromRoute.id, { headwayMinutes: value })}
                  step={5}
                  ariaLabel="Интервал движения в минутах"
                />
                <div>
                  <label className="ozon-label">Время первого отправления</label>
                  <input
                    type="time"
                    value={fromRoute.scheduleAnchorTime || '00:00'}
                    onChange={(e) => onUpdate(tripId, fromRoute.id, { scheduleAnchorTime: e.target.value })}
                    className="ozon-input bg-white"
                  />
                  <p className="text-[11px] text-ozon-text-secondary mt-1.5">
                    {headwayMinutes > 0
                      ? `Отправления: ${scheduleExample}… · ожидание ${waitMinutes} мин. Интервал 0 отключает расписание.`
                      : 'Без расписания: транспорт отправляется сразу после готовности.'}
                  </p>
                </div>
                <div>
                  <label className="ozon-label">Стоимость переезда ({currency})</label>
                  <div className="relative">
                    <Wallet size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ozon-text-secondary" />
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={fromRoute.cost || 0}
                      onChange={(e) => onUpdate(tripId, fromRoute.id, { cost: Math.max(0, Number(e.target.value) || 0) })}
                      className="ozon-input bg-white pl-8"
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-1.5 flex-wrap">
                {Object.entries(TRANSPORT_TYPES).map(([key, t]) => {
                  const isActive = key === transportKey
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onUpdate(tripId, fromRoute.id, { transportType: key })}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all border ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-ozon-card-gray text-ozon-text-primary border-transparent hover:border-ozon-line'
                      }`}
                    >
                      <span>{t.icon}</span>
                      <span>{t.name}</span>
                    </button>
                  )
                })}
              </div>

              <div className="flex items-start gap-1.5">
                <textarea
                  value={notes}
                  onChange={(e) => onUpdate(tripId, fromRoute.id, { details: e.target.value })}
                  placeholder="Номер рейса, перрон, заметки о переезде..."
                  className="flex-1 text-xs py-2 px-2.5 bg-ozon-card-gray border border-ozon-line rounded-inner resize-none focus:outline-none focus:border-ozon-accent"
                  rows={2}
                />
                <button
                  type="button"
                  onClick={() => setShowEmojis(!showEmojis)}
                  className="p-2 rounded-lg bg-ozon-card-gray hover:bg-ozon-badge-gray transition-colors"
                  title="Добавить эмодзи"
                >
                  <Smile size={14} className="text-ozon-text-secondary" />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showEmojis && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-8 gap-0.5 p-1.5 bg-ozon-card-gray rounded-inner">
                      {TRANSITION_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onUpdate(tripId, fromRoute.id, { details: notes + emoji })}
                          className="w-7 h-7 flex items-center justify-center text-sm hover:bg-white rounded-md transition-colors"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
