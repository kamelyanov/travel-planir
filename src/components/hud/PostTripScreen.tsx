import { useState } from 'react'
import { Flag, Repeat, Share2, Sparkles, X } from 'lucide-react'
import type { Trip } from '../../types'
import { formatDuration, getTripSummary } from '../../utils/timeUtils'
import { useTripStore } from '../../store/useTripStore'
import { useModalStore } from '../../store/useModalStore'
import { getTripAchievements } from '../../lib/tripReadiness'
import { getOnTimeStreak, markTripCelebrated, recordTripCompleted } from '../../lib/tripHistory'
import { shareTripImage } from '../../lib/shareCard'
import { Confetti } from '../ui/Confetti'

interface PostTripScreenProps {
  trip: Trip
  onClose: () => void
}

export function PostTripScreen({ trip, onClose }: PostTripScreenProps) {
  const [sharing, setSharing] = useState(false)
  const [streak, setStreak] = useState(() => getOnTimeStreak())
  const duplicateTrip = useTripStore((state) => state.duplicateTrip)
  const setActiveTrip = useTripStore((state) => state.setActiveTrip)
  const showToast = useModalStore((state) => state.showToast)

  const summary = getTripSummary(trip)
  const achievements = getTripAchievements(trip)
  const earned = achievements.filter((item) => item.earned)
  const lateMinutes = summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 0
    ? -summary.actualArrivalBufferMinutes
    : 0

  const handleFinish = () => {
    recordTripCompleted(trip.id, lateMinutes)
    markTripCelebrated(trip.id)
    setStreak(getOnTimeStreak())
    onClose()
    showToast('Поездка сохранена в истории — спасибо, что доверяли маршрут нам')
  }

  const handleRideAgain = () => {
    const copy = duplicateTrip(trip.id)
    if (!copy) return
    markTripCelebrated(trip.id)
    recordTripCompleted(trip.id, lateMinutes)
    setActiveTrip(copy.id)
    showToast('Копия поездки создана — обновите даты под новую поездку')
  }

  const handleShare = async () => {
    setSharing(true)
    const ok = await shareTripImage(trip)
    setSharing(false)
    if (!ok) showToast('Не получилось построить карточку — попробуйте ещё раз')
  }

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-canvas print-hidden animate-sheet-up"
      style={{ backgroundColor: 'rgb(var(--color-canvas))' }}
      role="dialog"
      aria-label="Поездка завершена"
    >
      <Confetti />
      <div className="flex items-center justify-between px-4 h-16 border-b border-line flex-shrink-0">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-dim">
          Итоги поездки
        </span>
        <button
          type="button"
          onClick={handleFinish}
          className="p-2 rounded-full text-ink-muted hover:text-ink hover:bg-white/[0.07] transition-colors"
          aria-label="Закрыть итоги"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-5 px-6 text-center overflow-y-auto py-6">
        <div className={`w-20 h-20 rounded-3xl flex items-center justify-center ${lateMinutes > 0 ? 'bg-danger-soft text-rose-300' : 'bg-positive-soft text-emerald-300'}`}>
          <Flag size={34} />
        </div>
        <div>
          <div className="text-2xl font-semibold text-ink">{trip.title || 'Поездка'} завершена</div>
          <div className="mt-1 text-sm text-ink-muted">
            {lateMinutes > 0
              ? `Опоздание ${formatDuration(lateMinutes)} — в следующий раз заложим больше`
              : summary.actualArrivalBufferMinutes !== null
                ? `Прибыли с запасом ${formatDuration(summary.actualArrivalBufferMinutes)}`
                : 'Маршрут пройден'}
          </div>
        </div>

        {streak > 0 && (
          <div className="rounded-xl border border-positive/40 bg-positive-soft px-4 py-2.5 text-[12px] font-semibold text-emerald-200">
            🔥 Серия без опозданий: {streak} {streak === 1 ? 'поездка' : streak < 5 ? 'поездки' : 'поездок'}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-1.5 max-w-[320px]">
          {earned.length > 0 ? earned.map((achievement) => (
            <span
              key={achievement.id}
              className="inline-flex items-center gap-1 rounded-full border border-positive/40 bg-positive-soft px-2.5 py-1 text-[10px] font-medium text-emerald-200"
            >
              <Sparkles size={10} />
              {achievement.label}
            </span>
          )) : (
            <span className="text-[11px] text-ink-dim">Медали не заработаны — повод вернуться и отточить маршрут</span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 px-4 pb-8 flex-shrink-0">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleRideAgain}
            className="ozon-btn-primary flex-1 py-3 text-sm justify-center"
          >
            <Repeat size={14} />
            Поехать снова
          </button>
          <button
            type="button"
            onClick={handleShare}
            disabled={sharing}
            className="ozon-btn-secondary flex-1 py-3 text-sm justify-center"
          >
            <Share2 size={14} />
            {sharing ? 'Строим…' : 'Поделиться'}
          </button>
        </div>
        <button
          type="button"
          onClick={handleFinish}
          className="ozon-btn-secondary py-3 text-sm justify-center"
        >
          Завершить
        </button>
      </div>
    </div>
  )
}
