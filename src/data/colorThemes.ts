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
    description: 'Сдержанная тёмная',
    canvas: '#15181D',
    surface: '#20242B',
    accent: '#F09A7E',
    browserColor: '#15181D',
  },
  {
    id: 'porcelain',
    name: 'Фарфор',
    description: 'Светлая и точная',
    canvas: '#F4F6F8',
    surface: '#FCFDFE',
    accent: '#BE462E',
    browserColor: '#F4F6F8',
  },
  {
    id: 'midnight',
    name: 'Полночь',
    description: 'Глубокая синяя',
    canvas: '#111722',
    surface: '#1B2330',
    accent: '#F09A7E',
    browserColor: '#111722',
  },
]

export const DEFAULT_COLOR_THEME = COLOR_THEMES[1]
