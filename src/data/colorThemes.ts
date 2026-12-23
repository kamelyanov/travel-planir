export type ColorThemeId = 'graphite' | 'porcelain' | 'midnight'

export interface ColorThemeOption {
  id: ColorThemeId
  name: string
  description: string
  canvas: string
  surface: string
  accent: string
  browserColor: string
}

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'graphite',
    name: 'Графит',
    description: 'Спокойная тёмная',
    canvas: '#0A0A0B',
    surface: '#1A1A1D',
    accent: '#3B82F6',
    browserColor: '#0A0A0B',
  },
  {
    id: 'porcelain',
    name: 'Фарфор',
    description: 'Тёплая светлая',
    canvas: '#F3F1EC',
    surface: '#FFFFFF',
    accent: '#2563EB',
    browserColor: '#F3F1EC',
  },
  {
    id: 'midnight',
    name: 'Полночь',
    description: 'Глубокая синяя',
    canvas: '#080D1A',
    surface: '#111B30',
    accent: '#818CF8',
    browserColor: '#080D1A',
  },
]

export const DEFAULT_COLOR_THEME = COLOR_THEMES[0]
