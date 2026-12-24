import { Check, Coffee, Flag, Luggage, MapPin, Send, TriangleAlert, X } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { TRANSPORT_TYPES } from '../../constants/themes'
import type { Trip } from '../../types'
import { formatDuration, getLiveStatus } from '../../utils/timeUtils'
import { useNow } from '../../hooks/useNow'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { copyShareMessage } from '../../lib/shareMessage'

interface LiveTripScreenProps {
  trip: Trip
  onClose: () => void
}

export function LiveTripScreen({ trip, onClose }: LiveTripScreenProps) {
  const now = useNow()
  const reduceMotion = useReducedMotion()
  const shiftTrip = useTripStore((state) => state.shiftTrip)
  const toggleChecklistItem = useTripStore((state) => state.toggleChecklistItem)
  const showToast = useModalStore((state) => state.showToast)
  const status = getLiveStatus(trip, now)

  if (!status) return null

  const checklist = trip.checklist || []
  const checklistDone = checklist.filter((item) => item.done).length
  const showPacking = status.phase === 'preparation' && checklist.length > 0

  const handleToggleChecklist = (itemId: string) => {
    const item = checklist.find((entry) => entry.id === itemId)
    navigator.vibrate?.(10)
    toggleChecklistItem(trip.id, itemId)
    if (item && !item.done && checklistDone + 1 === checklist.length) {
      navigator.vibrate?.([20, 60, 20])
      showToast('Всё собрано! Можно выдохнуть и выходить 🎒')
    }
  }

  const transport = status.phase === 'transit'
    ? TRANSPORT_TYPES[status.route?.transportType || 'walking'] || TRANSPORT_TYPES.walking
    : null

  const coffeeTime = status.countdownMinutes !== null && status.countdownMinutes >= 15

  const handleShift = (minutes: number) => {
    shiftTrip(trip.id, minutes)
    showToast(`Маршрут сдвинут на ${formatDuration(minutes)} и пересчитан от текущего времени`)
  }

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col bg-canvas print-hidden ${
        reduceMotion ? '' : 'animate-sheet-up'
      }`}
      style={{ backgroundColor: 'rgb(var(--color-canvas))' }}
      role="dialog"
      aria-label="Живой режим поездки"
    >
      <div className="flex items-center justify-between px-4 h-16 border-b border-line flex-shrink-0">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-dim">
          Живой режим
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full text-ink-muted hover:text-ink hover:bg-white/[0.07] transition-colors"
          aria-label="Закрыть живой режим"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6 text-center">
        <div
          className={`w-20 h-20 rounded-3xl flex items-center justify-center text-3xl ${
            status.isLate
              ? 'bg-danger-soft text-rose-300'
              : status.phase === 'transit' && transport
                ? 'text-white shadow-accent-glow'
                : 'bg-accent-soft text-accent'
          }`}
          style={status.phase === 'transit' && transport && !status.isLate ? { background: transport.gradient } : undefined}
        >
          {status.phase === 'preparation' ? <Luggage size={34} />
            : status.phase === 'stay' ? <Coffee size={34} />
            : status.phase === 'event' || status.phase === 'finished' ? <Flag size={34} />
            : transport?.icon || <MapPin size={34} />}
        </div>

        <div>
          <div className={`text-2xl font-semibold text-ink ${status.isLate ? 'text-rose-300' : ''}`}>
            {status.title}
          </div>
          <div className="mt-1 text-sm text-ink-muted max-w-[280px] mx-auto">{status.detail}</div>
        </div>

        {status.countdownMinutes !== null && (
          <div>
            <div className="text-[56px] font-bold tnum leading-none text-ink">
              {formatDuration(status.countdownMinutes)}
            </div>
            <div className="mt-1 text-[11px] uppercase tracking-[0.16em] text-ink-dim">
              {status.phase === 'preparation' ? 'до выхода' : 'осталось'}
            </div>
          </div>
        )}

        {status.isLate && (
          <div className="flex items-center gap-2 rounded-xl bg-danger-soft border border-danger/30 px-3 py-2 text-[12px] font-medium text-rose-200">
            <TriangleAlert size={13} />
            Опоздание — сдвиньте маршрут ниже
          </div>
        )}

        {!status.isLate && coffeeTime && (
          <div className="flex items-center gap-2 rounded-xl bg-positive-soft border border-positive/30 px-3 py-2 text-[12px] font-medium text-emerald-200">
            <Coffee size={13} />
            У вас есть время на кофе ☕
          </div>
        )}

        {showPacking && (
          <div className="w-full max-w-[320px] rounded-2xl border border-line bg-white/[0.03] px-3 py-3 text-left">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-dim">Сборы</span>
              <span className="text-[11px] text-ink-muted tnum">{checklistDone}/{checklist.length}</span>
            </div>
            <div className="space-y-1.5 max-h-[26vh] overflow-y-auto">
              {checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleChecklist(item.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/[0.05]"
                >
                  <span className={`w-6 h-6 rounded-lg border flex items-center justify-center flex-shrink-0 ${
                    item.done ? 'bg-accent border-accent text-white' : 'border-line-strong'
                  }`}>
                    {item.done && <Check size={13} />}
                  </span>
                  <span className={`text-[13px] ${item.done ? 'line-through text-ink-dim' : 'text-ink'}`}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 px-4 pb-8 flex-shrink-0">
        <button
          type="button"
          onClick={async () => {
            const ok = await copyShareMessage(trip, now)
            showToast(ok ? 'Сообщение скопировано — отправьте его в мессенджере' : 'Не удалось скопировать сообщение')
          }}
          className="ozon-btn-secondary py-2.5 text-xs justify-center"
        >
          <Send size={13} />
          Сообщить другу, где я
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleShift(10)}
            className="ozon-btn-secondary flex-1 py-3 text-sm justify-center"
          >
            Я опаздываю · +10 мин
          </button>
          <button
            type="button"
            onClick={() => handleShift(30)}
            className="ozon-btn-secondary flex-1 py-3 text-sm justify-center"
          >
            +30 мин
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="ozon-btn-primary py-3 text-sm justify-center"
        >
          Готово, смотрю канвас
        </button>
      </div>
    </div>
  )
}
