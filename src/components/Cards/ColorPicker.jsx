import { Check } from 'lucide-react'
import { CARD_THEMES } from '../../constants/themes'

export function ColorPicker({ currentTheme = 'white', onThemeChange }) {
  return (
    <div className="flex items-center gap-2.5 py-1 flex-wrap">
      {Object.entries(CARD_THEMES).map(([key, theme]) => (
        <button
          key={key}
          type="button"
          onClick={() => onThemeChange(key)}
          className="relative w-7 h-7 rounded-full transition-transform duration-150 hover:scale-110 flex items-center justify-center border border-black/10"
          style={{ backgroundColor: theme.dot }}
          title={`${theme.name} · ${theme.description}`}
          aria-label={`Цвет: ${theme.name}`}
        >
          {currentTheme === key && <Check size={13} className="text-white drop-shadow-sm" strokeWidth={3} />}
        </button>
      ))}
    </div>
  )
}
