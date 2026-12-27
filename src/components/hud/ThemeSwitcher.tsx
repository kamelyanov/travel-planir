import { useRef, useState } from 'react'
import { Check, Palette } from 'lucide-react'
import { COLOR_THEMES, type ColorThemeId } from '../../data/colorThemes'
import { useClickOutside } from '../../hooks/useClickOutside'

interface ThemeSwitcherProps {
  themeId: ColorThemeId
  onChange: (themeId: ColorThemeId) => void
}

export function ThemeSwitcher({ themeId, onChange }: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  useClickOutside(containerRef, () => setOpen(false), open)

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="icon-button"
        title="Цветовая тема"
        aria-label="Цветовая тема"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Palette size={15} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-[20px] border border-line bg-surface p-2 shadow-dock animate-context-menu-in" role="menu" aria-label="Выбор цветовой темы">
          <div className="panel-kicker px-2.5 pb-1.5 pt-1">Цветовая тема</div>
          {COLOR_THEMES.map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                onChange(theme.id)
                setOpen(false)
              }}
              className={`flex w-full items-center gap-3 rounded-inner border px-2.5 py-2 text-left transition-all ${
                theme.id === themeId
                  ? 'border-accent/40 bg-accent-soft'
                  : 'border-transparent hover:bg-surface-raised'
              }`}
              role="menuitemradio"
              aria-checked={theme.id === themeId}
            >
              <span className="flex h-9 w-11 flex-shrink-0 overflow-hidden rounded-lg border border-line-strong shadow-sm" style={{ backgroundColor: theme.canvas }} aria-hidden="true">
                <span className="m-1.5 flex-1 rounded-md border border-white/10" style={{ backgroundColor: theme.surface }} />
                <span className="h-full w-2" style={{ backgroundColor: theme.accent }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-ink">{theme.name}</span>
                <span className="mt-0.5 block text-[10px] text-ink-dim">{theme.description}</span>
              </span>
              {theme.id === themeId && <Check size={14} className="flex-shrink-0 text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
