import { Flag, Play } from 'lucide-react'
import type { CalcDirection } from '../../types'

const MODES: Array<{
  value: CalcDirection
  label: string
  shortLabel: string
  description: string
  icon: typeof Flag
}> = [
  { value: 'backward', label: 'К прибытию', shortLabel: 'К прибытию', description: 'Считаем, когда нужно выйти, чтобы успеть к событию', icon: Flag },
  { value: 'forward', label: 'От старта', shortLabel: 'От старта', description: 'Считаем, когда приедем, если выйти в заданное время', icon: Play },
]

interface ModeSwitchProps {
  direction: CalcDirection
  onChange: (direction: CalcDirection) => void
  className?: string
}

export function ModeSwitch({ direction, onChange, className = '' }: ModeSwitchProps) {
  const activeMode = MODES.find((mode) => mode.value === direction) || MODES[1]
  return (
    <div className={`flex flex-col items-center gap-1.5 ${className}`} aria-label="Режим расчёта маршрута">
      <div className="hud-pill flex items-center gap-0.5 p-1">
        {MODES.map(({ value, label, icon: Icon }) => {
          const active = direction === value
          return (
            <button
              key={value}
              type="button"
              onClick={() => onChange(value)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                active
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink hover:bg-white/[0.06]'
              }`}
              aria-pressed={active}
              title={MODES.find((mode) => mode.value === value)?.description}
            >
              <Icon size={12} />
              {label}
            </button>
          )
        })}
      </div>
      <span className="hidden xl:block text-[10px] text-ink-dim px-3 py-0.5 rounded-full bg-canvas/60 backdrop-blur-sm" title={activeMode.description}>
        {activeMode.description}
      </span>
    </div>
  )
}
