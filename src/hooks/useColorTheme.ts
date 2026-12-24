import { useEffect, useState } from 'react'
import { COLOR_THEMES, DEFAULT_COLOR_THEME, type ColorThemeId } from '../data/colorThemes'

const STORAGE_KEY = 'travel_color_theme'

function getInitialTheme(): ColorThemeId {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (COLOR_THEMES.some((theme) => theme.id === stored)) return stored as ColorThemeId
  const hour = new Date().getHours()
  return hour >= 21 || hour < 6 ? 'midnight' : DEFAULT_COLOR_THEME.id
}

export function useColorTheme() {
  const [themeId, setThemeId] = useState<ColorThemeId>(getInitialTheme)

  useEffect(() => {
    const theme = COLOR_THEMES.find((item) => item.id === themeId) || DEFAULT_COLOR_THEME
    document.documentElement.dataset.colorTheme = theme.id
    document.documentElement.style.colorScheme = theme.id === 'porcelain' ? 'light' : 'dark'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.browserColor)
    localStorage.setItem(STORAGE_KEY, theme.id)
  }, [themeId])

  return { themeId, setThemeId }
}
