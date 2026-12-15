import { Minus, Plus } from 'lucide-react'
import { formatDuration } from '../../utils/timeUtils'

export function DurationStepper({ value, onChange, step = 15, label, hint, ariaLabel = 'Длительность в минутах' }) {
  const duration = Math.max(0, Number(value) || 0)
  const setDuration = (nextValue) => onChange(Math.max(0, Math.round(nextValue) || 0))

  return (
    <div>
      {label && <label className="ozon-label">{label}{hint && ` ${hint}`}</label>}
      <div className="flex items-center gap-2">
        <div className="inline-flex items-center bg-white border border-ozon-line rounded-inner overflow-hidden">
          <button
            type="button"
            onClick={() => setDuration(duration - step)}
            disabled={duration <= 0}
            className="px-3 py-2.5 hover:bg-ozon-card-gray text-ozon-text-secondary transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            title={`Минус ${step} минут`}
          >
            <Minus size={14} />
          </button>
          <input
            type="number"
            min="0"
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="w-16 text-center text-sm font-semibold tnum border-x border-ozon-line py-2 focus:outline-none focus:bg-blue-50/40"
            aria-label={ariaLabel}
          />
          <button
            type="button"
            onClick={() => setDuration(duration + step)}
            className="px-3 py-2.5 hover:bg-ozon-card-gray text-ozon-text-secondary transition-colors"
            title={`Плюс ${step} минут`}
          >
            <Plus size={14} />
          </button>
        </div>
        <span className="text-xs text-ozon-text-secondary tnum">{formatDuration(duration)}</span>
      </div>
    </div>
  )
}
