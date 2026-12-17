import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { TRANSPORT_TYPES } from '../constants/themes'
import {
  createDateTime,
  formatDuration,
  getRouteTimingInsights,
  getPreparationStart,
  getTravelDurationMinutes,
  getTripSummary,
  getWaitMinutes,
} from '../utils/timeUtils'
import { getTripDisplayTitle } from './tripFactory'

function pad(value) {
  return String(value).padStart(2, '0')
}

function toIcsDateTime(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`
}

function toIcsUtcStamp(date) {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function buildVEvent({ uid, start, end, summary, description, alarmMinutes, dtstamp }) {
  const alarm = alarmMinutes > 0
    ? [
        'BEGIN:VALARM',
        `TRIGGER:-PT${alarmMinutes}M`,
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(summary)}`,
        'END:VALARM',
      ]
    : []
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@travel-planner`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${toIcsDateTime(start)}`,
    `DTEND:${toIcsDateTime(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    description ? `DESCRIPTION:${escapeIcsText(description)}` : '',
    ...alarm,
    'END:VEVENT',
  ].filter(Boolean)
}

export function buildTripIcs(trip) {
  const routes = trip?.routes || []
  const summary = getTripSummary(trip)
  const dtstamp = toIcsUtcStamp(new Date())
  const events = []

  routes.forEach((route, index) => {
    const isFirst = index === 0
    const isLast = index === routes.length - 1
    const start = isFirst
      ? getPreparationStart(route)
      : createDateTime(route.dates?.startDate, route.dates?.startTime)
    const end = createDateTime(route.dates?.endDate, route.dates?.endTime)
    const place = route.destination?.name || `Точка ${index + 1}`
    const next = routes[index + 1]

    if (isFirst && start && end && end > start) {
      events.push(buildVEvent({
        uid: `${route.id}-prep`,
        start,
        end,
        summary: `Сборы: ${place}`,
        description: `Начало сборов по плану «${getTripDisplayTitle(trip)}»`,
        alarmMinutes: 15,
        dtstamp,
      }))
    }
    if (!isLast && end) {
      const nextStart = createDateTime(next.dates?.startDate, next.dates?.startTime)
      const transport = TRANSPORT_TYPES[route.transportType] || TRANSPORT_TYPES.walking
      const legEnd = nextStart || new Date(end.getTime() + getTravelDurationMinutes(route) * 60000)
      events.push(buildVEvent({
        uid: `${route.id}-dep`,
        start: end,
        end: legEnd,
        summary: isFirst
          ? `Отправление (${transport.name})`
          : `${transport.name}: ${place} → ${next.destination?.name || 'следующая точка'}`,
        description: route.details || `Время в пути: ${formatDuration(getTravelDurationMinutes(route))}`,
        alarmMinutes: isFirst ? 10 : 0,
        dtstamp,
      }))
    }
    if (isLast) {
      const eventStart = createDateTime(route.eventDate || route.dates?.startDate, route.eventTime)
      const arrival = start || end
      if (eventStart) {
        events.push(buildVEvent({
          uid: `${route.id}-event`,
          start: eventStart,
          end: new Date(eventStart.getTime() + 30 * 60000),
          summary: `Событие: ${place}`,
          description: arrival
            ? `Рекомендуемое время прибытия: ${format(arrival, 'HH:mm')} (запас ${route.preEventBufferMinutes || 0} мин)`
            : '',
          alarmMinutes: 0,
          dtstamp,
        }))
      } else if (arrival) {
        events.push(buildVEvent({
          uid: `${route.id}-arrival`,
          start: arrival,
          end: new Date(arrival.getTime() + 15 * 60000),
          summary: `Прибытие: ${place}`,
          description: `Прибытие по маршруту «${getTripDisplayTitle(trip)}»`,
          alarmMinutes: 0,
          dtstamp,
        }))
      }
    }
  })

  if (events.length === 0 && summary.hasSchedule && summary.leaveDate && summary.leaveTime) {
    const fallbackStart = createDateTime(summary.leaveDate, summary.leaveTime)
    if (fallbackStart) {
      events.push(buildVEvent({
        uid: `${trip.id}-trip`,
        start: fallbackStart,
        end: new Date(fallbackStart.getTime() + 30 * 60000),
        summary: getTripDisplayTitle(trip),
        alarmMinutes: 10,
        dtstamp,
      }))
    }
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Travel Planner//Trip Schedule//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Travel Planner',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function buildTripText(trip) {
  const routes = trip?.routes || []
  const summary = getTripSummary(trip)
  const insights = getRouteTimingInsights(routes)
  const lines = [`📍 ${getTripDisplayTitle(trip)}`]

  if (summary.hasSchedule) {
    const dateLabel = summary.startDate
      ? ` (${format(new Date(`${summary.startDate}T12:00:00`), 'd MMM yyyy', { locale: ru })})`
      : ''
    if (summary.startTime !== summary.leaveTime) {
      lines.push(`Сборы: ${summary.startTime}${dateLabel}`)
    }
    lines.push(`Выход / отправление: ${summary.leaveTime}`)
    lines.push(`Прибытие: ${summary.endTime}${summary.endDate && summary.endDate !== summary.startDate ? ` (${summary.endDate})` : ''}`)
    if (summary.eventTime) {
      lines.push(`Событие: ${summary.eventTime} · нужно быть за ${summary.arrivalBufferMinutes} мин`)
    }
    if (summary.totalMinutes !== null) {
      lines.push(`Общее время: ${formatDuration(summary.totalMinutes)} (в пути ${formatDuration(summary.travelMinutes)}${summary.waitMinutes ? ` + ожидание ${formatDuration(summary.waitMinutes)}` : ''})`)
    }
    if (summary.totalCost > 0) {
      lines.push(`Бюджет: ${summary.totalCost} ${trip.currency || '₽'}`)
    }
  }

  routes.forEach((route, index) => {
    const isFirst = index === 0
    const isLast = index === routes.length - 1
    const name = route.destination?.name || `Точка ${index + 1}`
    const stay = route.stayDuration || 0
    if (isFirst && stay > 0) {
      lines.push(`• ${name}: сборы ${formatDuration(stay)} · выход ${route.dates?.endTime || '--:--'}`)
    } else if (isLast) {
      lines.push(`• ${name}: прибытие ${route.dates?.startTime || '--:--'}`)
    } else {
      const wait = getWaitMinutes(route)
      const insight = insights[index]
      lines.push(`• ${name}: стоянка ${formatDuration(stay)}${insight?.hasConflict ? ' (опоздание!)' : ''}${wait > 0 ? ` · ожидание ${formatDuration(wait)}` : ''} · отправление ${route.dates?.endTime || '--:--'}`)
    }
    if (!isLast) {
      const transport = TRANSPORT_TYPES[route.transportType] || TRANSPORT_TYPES.walking
      lines.push(`  ${transport.icon} ${transport.name} ${formatDuration(getTravelDurationMinutes(route))} (${route.dates?.endTime || '--:--'} → ${routes[index + 1].dates?.startTime || '--:--'})`)
    }
  })

  return lines.join('\n')
}

export function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function exportTripToCalendar(trip) {
  const safeTitle = getTripDisplayTitle(trip).replace(/[^\wа-яё-]+/gi, '_').slice(0, 50) || 'trip'
  downloadFile(`${safeTitle}.ics`, buildTripIcs(trip), 'text/calendar;charset=utf-8')
}

export async function copyTripSummary(trip) {
  const text = buildTripText(trip)
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return true
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  return copied
}
