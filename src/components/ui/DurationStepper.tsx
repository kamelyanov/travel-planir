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
        <div className="inline-flex items-center overflow-hidden rounded-xl border border-line bg-surface-raised">
          <button
            type="button"
            onClick={() => setDuration(duration - step)}
            disabled={duration <= 0}
            className="flex h-11 w-11 items-center justify-center text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
            title={`Минус ${step} минут`}
          >
            <Minus size={14} />
          </button>
          <input
            type="number"
            min="0"
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="h-11 w-14 border-x border-line bg-transparent text-center text-base font-semibold text-ink tnum focus:bg-accent-soft/40 focus:outline-none"
            aria-label={ariaLabel}
          />
          <button
            type="button"
            onClick={() => setDuration(duration + step)}
            className="flex h-11 w-11 items-center justify-center text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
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
