import { Check } from 'lucide-react'
import { COLOR_THEME_KEYS, CARD_THEMES } from '../../constants/themes'
import type { ColorTheme } from '../../types'

interface ColorPickerProps {
  currentTheme?: ColorTheme
  onThemeChange: (theme: ColorTheme) => void
}

export function ColorPicker({ currentTheme = 'white', onThemeChange }: ColorPickerProps) {
  return (
    <div className="flex items-center gap-2.5 py-1 flex-wrap">
      {COLOR_THEME_KEYS.map((key) => {
        const theme = CARD_THEMES[key]
        return (
          <button
            key={key}
            type="button"
            onClick={() => onThemeChange(key)}
            className="relative w-7 h-7 rounded-full transition-transform duration-150 hover:scale-110 flex items-center justify-center border border-white/15"
            style={{ backgroundColor: theme.dot }}
            title={`${theme.name} · ${theme.description}`}
            aria-label={`Цвет: ${theme.name}`}
          >
            {currentTheme === key && <Check size={13} className="text-canvas drop-shadow-sm" strokeWidth={3} />}
          </button>
        )
      })}
    </div>
  )
}
