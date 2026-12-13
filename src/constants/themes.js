export const CARD_THEMES = {
  gray: {
    name: 'Серый',
    card: '#F8FAFC',
    cardDark: '#E2E8F0',
    notes: '#F1F5F9',
    badge: '#E2E8F0',
    dot: '#64748B',
    description: 'Старт/Финиш',
  },
  white: {
    name: 'Белый',
    card: '#FFFFFF',
    cardDark: '#F1F5F9',
    notes: '#F8FAFC',
    badge: '#F1F5F9',
    dot: '#2563EB',
    description: 'Базовый',
  },
  green: {
    name: 'Зелёный',
    card: '#F0FDF4',
    cardDark: '#BBF7D0',
    notes: '#DCFCE7',
    badge: '#BBF7D0',
    dot: '#16A34A',
    description: 'Фиксировано',
  },
  blue: {
    name: 'Синий',
    card: '#EFF6FF',
    cardDark: '#BFDBFE',
    notes: '#DBEAFE',
    badge: '#BFDBFE',
    dot: '#2563EB',
    description: 'Отдых',
  },
  orange: {
    name: 'Оранжевый',
    card: '#FFF7ED',
    cardDark: '#FED7AA',
    notes: '#FFEDD5',
    badge: '#FED7AA',
    dot: '#EA580C',
    description: 'Еда',
  },
  pink: {
    name: 'Розовый',
    card: '#FDF2F8',
    cardDark: '#FBCFE8',
    notes: '#FCE7F3',
    badge: '#FBCFE8',
    dot: '#DB2777',
    description: 'Развлечения',
  },
  red: {
    name: 'Красный',
    card: '#FEF2F2',
    cardDark: '#FECACA',
    notes: '#FEE2E2',
    badge: '#FECACA',
    dot: '#DC2626',
    description: 'Тревога',
  },
}

export const TRANSPORT_TYPES = {
  walking: { icon: '🚶', name: 'Пешком', color: '#64748B', gradient: 'linear-gradient(180deg, #94A3B8 0%, #64748B 100%)' },
  bus: { icon: '🚌', name: 'Автобус', color: '#EA580C', gradient: 'linear-gradient(180deg, #FB923C 0%, #EA580C 100%)' },
  tram: { icon: '🚋', name: 'Трамвай', color: '#DC2626', gradient: 'linear-gradient(180deg, #F87171 0%, #DC2626 100%)' },
  train: { icon: '🚆', name: 'Поезд', color: '#4F46E5', gradient: 'linear-gradient(180deg, #818CF8 0%, #4F46E5 100%)' },
  metro: { icon: '🚇', name: 'Метро', color: '#E11D48', gradient: 'linear-gradient(180deg, #FB7185 0%, #E11D48 100%)' },
  taxi: { icon: '🚕', name: 'Такси', color: '#CA8A04', gradient: 'linear-gradient(180deg, #FACC15 0%, #CA8A04 100%)' },
  flight: { icon: '✈️', name: 'Самолёт', color: '#2563EB', gradient: 'linear-gradient(180deg, #60A5FA 0%, #2563EB 100%)' },
  car: { icon: '🚗', name: 'Машина', color: '#16A34A', gradient: 'linear-gradient(180deg, #4ADE80 0%, #16A34A 100%)' },
}

export const TRANSITION_EMOJIS = [
  '📍', '🏨', '🍽️', '☕', '🛒', '📸', '🎫', '💰',
  '🗺️', '📌', '⚠️', '✅', '❌', '💡', '🕐', '🚶',
  '🚕', '🚇', '🚌', '🚋', '🚆', '✈️', '🏖️', '🎭',
]

export const POINT_TYPES = {
  start: 'start',
  normal: 'normal',
  finish: 'finish',
}
