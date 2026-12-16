import { Flag, Play } from 'lucide-react'

const MODES = [
  { value: 'backward', label: 'К прибытию', description: 'Рассчитаем, когда выйти', icon: Flag },
  { value: 'forward', label: 'От отправления', description: 'Рассчитаем, когда приедете', icon: Play },
]

export function CalculationModeSwitch({ direction, onChange }) {
  return (
    <section className="rounded-card bg-white border border-ozon-line shadow-card p-4 mb-5" aria-label="Режим расчёта маршрута">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-button bg-slate-100">
        {MODES.map(({ value, label, icon: Icon }) => {
          const active = direction === value
          return (
            <button
              key={value}
              type="button"
              onClick={() => onChange(value)}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active ? 'bg-ozon-accent text-white shadow-sm' : 'text-ozon-text-secondary hover:bg-white hover:text-ozon-text-primary'
              }`}
              aria-pressed={active}
            >
              <Icon size={13} />
              {label}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-center text-[11px] text-ozon-text-secondary">
        {MODES.find((mode) => mode.value === direction)?.description}
      </p>
    </section>
  )
}
