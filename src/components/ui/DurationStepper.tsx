import { Minus, Plus } from 'lucide-react'
import { formatDuration } from '../../utils/timeUtils'

interface DurationStepperProps {
  value: number
  onChange: (value: number) => void
  step?: number
  label?: string
  hint?: string
  ariaLabel?: string
}

export function DurationStepper({
  value,
  onChange,
  step = 15,
  label,
  hint,
  ariaLabel = 'Длительность в минутах',
}: DurationStepperProps) {
  const duration = Math.max(0, Number(value) || 0)
  const setDuration = (nextValue: number) => onChange(Math.max(0, Math.round(nextValue) || 0))

  return (
    <div>
      {label && <label className="ozon-label">{label}{hint && ` ${hint}`}</label>}
      <div className="flex items-center gap-2">
        <div className="inline-flex items-center bg-white/[0.04] border border-line rounded-inner overflow-hidden">
          <button
            type="button"
            onClick={() => setDuration(duration - step)}
            disabled={duration <= 0}
            className="px-3 py-2.5 hover:bg-white/[0.07] text-ink-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            title={`Минус ${step} минут`}
          >
            <Minus size={14} />
          </button>
          <input
            type="number"
            min="0"
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="w-16 text-center text-sm font-semibold tnum bg-transparent border-x border-line py-2 focus:outline-none focus:bg-accent-soft/40"
            aria-label={ariaLabel}
          />
          <button
            type="button"
            onClick={() => setDuration(duration + step)}
            className="px-3 py-2.5 hover:bg-white/[0.07] text-ink-muted transition-colors"
            title={`Плюс ${step} минут`}
          >
            <Plus size={14} />
          </button>
        </div>
        <span className="text-xs text-ink-muted tnum">{formatDuration(duration)}</span>
      </div>
    </div>
  )
}
