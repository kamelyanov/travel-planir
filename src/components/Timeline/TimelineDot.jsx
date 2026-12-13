import { CARD_THEMES } from '../../constants/themes'

export function TimelineDot({ theme = 'white', isActive = false, isLocked = false, size = 'sm' }) {
  const themeConfig = CARD_THEMES[theme] || CARD_THEMES.white
  const dimension = size === 'lg' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'

  return (
    <div
      className={`${dimension} rounded-full transition-all duration-200 ${isLocked ? 'ring-4 ring-slate-200' : ''}`}
      style={{
        backgroundColor: isActive || isLocked ? themeConfig.dot : '#FFFFFF',
        border: `2px solid ${isActive || isLocked ? themeConfig.dot : '#94A3B8'}`,
      }}
    />
  )
}
