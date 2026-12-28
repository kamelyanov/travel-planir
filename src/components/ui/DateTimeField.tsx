import { Pin } from 'lucide-react'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import { TimeInput } from './TimeInput'

interface DateTimeFieldProps {
  label?: string
  dateValue: string
  timeValue: string
  onDateChange: (value: string) => void
  onTimeChange: (value: string) => void
  timeEditable?: boolean
  onTimeClick?: () => void
  timeError?: boolean
  errorMessage?: string
}

export function DateTimeField({
  label,
  dateValue,
  timeValue,
  onDateChange,
  onTimeChange,
  timeEditable = true,
  onTimeClick,
  timeError = false,
  errorMessage = '',
}: DateTimeFieldProps) {
  const isFlashing = useFlashOnChange(timeValue)

  return (
    <div>
      {label && <label className="ozon-label">{label}</label>}
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-2">
        <input
          type="date"
          value={dateValue || ''}
          onChange={(e) => onDateChange(e.target.value)}
          className="ozon-input"
          aria-label={label ? `${label}: дата` : 'Дата'}
        />
        {timeEditable ? (
          <TimeInput
            value={timeValue || ''}
            onValueChange={onTimeChange}
            placeholder="чч:мм"
            className={`ozon-input min-w-0 px-2 font-semibold ${timeError ? 'border-danger ring-2 ring-danger/25' : ''} ${isFlashing ? 'animate-flash-value' : ''}`}
            aria-label={label ? `${label}: время` : 'Время'}
            aria-invalid={timeError || undefined}
          />
        ) : (
          <div
            className={`ozon-time-readonly ${isFlashing ? 'animate-flash-value' : ''}`}
            onClick={onTimeClick}
            title={onTimeClick ? 'Нажмите, чтобы закрепить и изменить время' : 'Рассчитывается автоматически'}
            aria-readonly="true"
            data-testid="readonly-time-chip"
          >
            <span>{timeValue || '--:--'}</span>
            {onTimeClick && <Pin size={11} className="flex-shrink-0 opacity-60" />}
          </div>
        )}
      </div>
      {errorMessage && (
        <p className="text-[11px] text-rose-300 font-medium mt-1.5 leading-relaxed">{errorMessage}</p>
      )}
    </div>
  )
}
