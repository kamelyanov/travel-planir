import type { CardTheme, ColorTheme, PointType, TransportMeta, TransportType } from '../types'

export const CARD_THEMES: Record<ColorTheme, CardTheme> = {
  gray: {
    name: 'Серый',
    card: '#18181B',
    cardDark: '#27272A',
    notes: '#1F1F23',
    badge: '#27272A',
    dot: '#A1A1AA',
    description: 'Старт/Финиш',
  },
  white: {
    name: 'Белый',
    card: '#141416',
    cardDark: '#232326',
    notes: '#1B1B1F',
    badge: '#232326',
    dot: '#5B8CFF',
    description: 'Базовый',
  },
  green: {
    name: 'Зелёный',
    card: '#122019',
    cardDark: '#1D3A2B',
    notes: '#15261D',
    badge: '#1D3A2B',
    dot: '#34D399',
    description: 'Фиксировано',
  },
  blue: {
    name: 'Синий',
    card: '#121A2A',
    cardDark: '#1E2D4A',
    notes: '#152036',
    badge: '#1E2D4A',
    dot: '#60A5FA',
    description: 'Отдых',
  },
  orange: {
    name: 'Оранжевый',
    card: '#221A12',
    cardDark: '#3B2A1A',
    notes: '#281E15',
    badge: '#3B2A1A',
    dot: '#FB923C',
    description: 'Еда',
  },
  pink: {
    name: 'Розовый',
    card: '#221520',
    cardDark: '#3B2035',
    notes: '#281925',
    badge: '#3B2035',
    dot: '#F472B6',
    description: 'Развлечения',
  },
  red: {
    name: 'Красный',
    card: '#231516',
    cardDark: '#3F2023',
    notes: '#29191A',
    badge: '#3F2023',
    dot: '#F87171',
    description: 'Тревога',
  },
}

export const TRANSPORT_TYPES: Record<TransportType, TransportMeta> = {
  walking: { icon: '🚶', name: 'Пешком', color: '#94A3B8', gradient: 'linear-gradient(180deg, #CBD5E1 0%, #94A3B8 100%)' },
  bus: { icon: '🚌', name: 'Автобус', color: '#FB923C', gradient: 'linear-gradient(180deg, #FDBA74 0%, #FB923C 100%)' },
  tram: { icon: '🚋', name: 'Трамвай', color: '#F87171', gradient: 'linear-gradient(180deg, #FCA5A5 0%, #F87171 100%)' },
  train: { icon: '🚆', name: 'Поезд', color: '#818CF8', gradient: 'linear-gradient(180deg, #A5B4FC 0%, #818CF8 100%)' },
  metro: { icon: '🚇', name: 'Метро', color: '#FB7185', gradient: 'linear-gradient(180deg, #FDA4AF 0%, #FB7185 100%)' },
  taxi: { icon: '🚕', name: 'Такси', color: '#FACC15', gradient: 'linear-gradient(180deg, #FDE68A 0%, #FACC15 100%)' },
  flight: { icon: '✈️', name: 'Самолёт', color: '#60A5FA', gradient: 'linear-gradient(180deg, #93C5FD 0%, #60A5FA 100%)' },
  car: { icon: '🚗', name: 'Машина', color: '#4ADE80', gradient: 'linear-gradient(180deg, #86EFAC 0%, #4ADE80 100%)' },
}

export const TRANSITION_EMOJIS = [
  '📍', '🏨', '🍽️', '☕', '🛒', '📸', '🎫', '💰',
  '🗺️', '📌', '⚠️', '✅', '❌', '💡', '🕐', '🚶',
  '🚕', '🚇', '🚌', '🚋', '🚆', '✈️', '🏖️', '🎭',
]

export const POINT_TYPES: Record<PointType, PointType> = {
  start: 'start',
  normal: 'normal',
  finish: 'finish',
}

export const COLOR_THEME_KEYS = Object.keys(CARD_THEMES) as ColorTheme[]
export const TRANSPORT_KEYS = Object.keys(TRANSPORT_TYPES) as TransportType[]
