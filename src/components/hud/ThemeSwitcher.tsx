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
        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-all hover:scale-105 hover:bg-white/[0.06] hover:text-ink active:scale-95"
        title="Цветовая тема"
        aria-label="Цветовая тема"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Palette size={15} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-card border border-line-strong bg-surface/95 p-2 shadow-dock backdrop-blur-2xl animate-sheet-up" role="menu" aria-label="Выбор цветовой темы">
          <div className="px-2 pb-1.5 pt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-dim">Цветовая тема</div>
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
                  : 'border-transparent hover:border-line hover:bg-white/[0.05]'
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
