import type { TripTemplate } from '../types'

export interface BufferPreset {
  label: string
  minutes: number
}

export const BUFFER_PRESETS: BufferPreset[] = [
  { label: 'Без запаса', minutes: 0 },
  { label: '15 мин', minutes: 15 },
  { label: '30 мин', minutes: 30 },
  { label: '60 мин', minutes: 60 },
]

export const TRIP_TEMPLATES: TripTemplate[] = [
  {
    id: 'arrive-by',
    icon: '⏰',
    title: 'Успеть ко времени',
    description: 'Знаете, во сколько нужно быть на месте. Задаёте время события и запас — рассчитаем, когда начать сборы и выйти.',
    calcDirection: 'backward',
    routes: [
      {
        destination: { name: 'Старт', address: '' },
        pointType: 'start',
        colorTheme: 'gray',
        stayDuration: 20,
        transportType: 'walking',
        travelDuration: 10,
      },
      {
        destination: { name: 'Пересадка', address: '' },
        pointType: 'normal',
        stayDuration: 5,
        transportType: 'train',
        travelDuration: 40,
        headwayMinutes: 20,
        scheduleAnchorTime: '05:00',
      },
      {
        destination: { name: 'Место события', address: '' },
        pointType: 'finish',
        colorTheme: 'gray',
        eventTime: '12:00',
        preEventBufferMinutes: 90,
      },
    ],
  },
  {
    id: 'depart-at',
    icon: '🧭',
    title: 'Рассчитать время прибытия',
    description: 'Знаете, когда выезжаете. Задаёте время выхода и длительность переездов — покажем, во сколько будете на месте.',
    calcDirection: 'forward',
    routes: [
      {
        destination: { name: 'Старт', address: '' },
        pointType: 'start',
        colorTheme: 'gray',
        stayDuration: 40,
        transportType: 'walking',
        travelDuration: 10,
      },
      {
        destination: { name: 'Пересадка', address: '' },
        pointType: 'normal',
        stayDuration: 0,
        transportType: 'train',
        travelDuration: 45,
        headwayMinutes: 20,
        scheduleAnchorTime: '00:00',
      },
      {
        destination: { name: 'Место прибытия', address: '' },
        pointType: 'finish',
        colorTheme: 'gray',
      },
    ],
  },
  {
    id: 'free-time',
    icon: '⏳',
    title: 'Распределить время между выходом и приходом',
    description: 'Несколько остановок перед событием. Покажем, сколько времени можно провести в каждой точке, чтобы никуда не опоздать.',
    calcDirection: 'backward',
    routes: [
      {
        destination: { name: 'Старт', address: '' },
        pointType: 'start',
        colorTheme: 'gray',
        stayDuration: 10,
        transportType: 'walking',
        travelDuration: 15,
      },
      {
        destination: { name: 'Остановка', address: '' },
        pointType: 'normal',
        stayDuration: 60,
        transportType: 'bus',
        travelDuration: 25,
      },
      {
        destination: { name: 'Место события', address: '' },
        pointType: 'finish',
        colorTheme: 'gray',
        eventTime: '19:00',
        preEventBufferMinutes: 30,
      },
    ],
  },
]
