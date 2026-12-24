import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { TRANSPORT_TYPES } from '../constants/themes'
import {
  createDateTime,
  formatDuration,
  getActualArrivalBufferMinutes,
  getHeadwayMinutes,
  getRouteFeasibility,
  getRouteTimingInsights,
  getPreparationStart,
  getPreparationTime,
  getTimeConflicts,
  getTravelDurationMinutes,
  getTripSummary,
  getWaitMinutes,
} from '../utils/timeUtils'
import type { Route, RouteTimingInsightOrNull, Trip, TripSummary } from '../types'
import { getTripDisplayTitle } from './tripFactory'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toIcsDateTime(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`
}

function toIcsUtcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
}

interface VEventInput {
  uid: string
  start: Date
  end: Date
  summary: string
  description?: string
  alarmMinutes: number
  dtstamp: string
}

function escapeIcsText(text: unknown): string {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function buildVEvent({ uid, start, end, summary, description, alarmMinutes, dtstamp }: VEventInput): string {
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
  ].filter(Boolean).join('\r\n')
}

export function buildTripIcs(trip: Trip): string {
  const routes = trip?.routes || []
  const summary = getTripSummary(trip)
  const dtstamp = toIcsUtcStamp(new Date())
  const events: string[] = []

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
    if (!isLast && next && end) {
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
        description: '',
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

export function buildTripText(trip: Trip): string {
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

export function downloadFile(filename: string, content: string, mimeType: string): void {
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

export function exportTripToCalendar(trip: Trip): void {
  const safeTitle = getTripDisplayTitle(trip).replace(/[^\wа-яё-]+/gi, '_').slice(0, 50) || 'trip'
  downloadFile(`${safeTitle}.ics`, buildTripIcs(trip), 'text/calendar;charset=utf-8')
}

export function buildTripStandaloneHtml(trip: Trip): string {
  const summary = getTripSummary(trip)
  const rows = (trip.routes || []).map((route) => `
    <tr>
      <td class="t">${route.dates.startTime || '--:--'}</td>
      <td>${escapeHtml(route.destination.name || 'Точка')}</td>
      <td class="t">${route.dates.endTime || '--:--'}</td>
      <td>${route.cost > 0 ? `${route.cost} ${escapeHtml(trip.currency || '₽')}` : '—'}</td>
    </tr>`).join('')
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(getTripDisplayTitle(trip))}</title>
<style>
body{font-family:system-ui,sans-serif;background:#101216;color:#F4F5F7;max-width:640px;margin:0 auto;padding:24px}
h1{font-size:22px}p.sub{color:#9AA0AA}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
td{padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.1)}
td.t{font-variant-numeric:tabular-nums;white-space:nowrap;color:#5B8CFF}
.meta{margin-top:16px;color:#34D399;font-size:14px}
</style>
</head>
<body>
<h1>${escapeHtml(getTripDisplayTitle(trip))}</h1>
<p class="sub">${escapeHtml(summary.origin)} → ${escapeHtml(summary.destination)} · выход ${summary.leaveTime || '--:--'} · событие ${summary.endTime || '--:--'}</p>
<table>${rows}</table>
<p class="meta">Собрано в Travel Planir</p>
</body>
</html>`
}

export function exportTripToStandaloneHtml(trip: Trip): void {
  const safeTitle = getTripDisplayTitle(trip).replace(/[^\wа-яё-]+/gi, '_').slice(0, 50) || 'trip'
  downloadFile(`${safeTitle}.html`, buildTripStandaloneHtml(trip), 'text/html;charset=utf-8')
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatPrintDate(dateStr: string): string {
  if (!dateStr) return ''
  const parsed = new Date(`${dateStr}T12:00:00`)
  return Number.isNaN(parsed.getTime()) ? dateStr : format(parsed, 'd MMMM yyyy', { locale: ru })
}

interface PrintCard {
  label: string
  value: string
  hint: string
}

function buildPrintSummaryCards(summary: TripSummary, trip: Partial<Trip>, isBackward: boolean): string {
  const cards: PrintCard[] = []
  if (summary.startTime !== summary.leaveTime) {
    cards.push({
      label: 'Начать сборы',
      value: summary.startTime || '--:--',
      hint: summary.startDate ? formatPrintDate(summary.startDate) : '',
    })
  }
  cards.push({
    label: isBackward && summary.startTime !== summary.leaveTime ? 'Отправление' : 'Выход / отправление',
    value: summary.leaveTime || '--:--',
    hint: summary.startDate ? formatPrintDate(summary.startDate) : '',
  })
  cards.push({
    label: 'Прибытие',
    value: summary.endTime || '--:--',
    hint: summary.endDate ? formatPrintDate(summary.endDate) : '',
  })
  if (summary.eventTime) {
    cards.push({
      label: 'Событие',
      value: summary.eventTime,
      hint: summary.eventDate ? formatPrintDate(summary.eventDate) : '',
    })
  }
  if (summary.totalMinutes !== null) {
    const parts = [`в пути ${formatDuration(summary.travelMinutes)}`]
    if (summary.waitMinutes > 0) parts.push(`ожидание ${formatDuration(summary.waitMinutes)}`)
    cards.push({ label: 'Общее время', value: formatDuration(summary.totalMinutes), hint: parts.join(' · ') })
  }
  if (summary.totalCost > 0) {
    cards.push({ label: 'Бюджет', value: `${summary.totalCost} ${trip.currency || '₽'}`, hint: 'сумма по всем участкам' })
  }
  return cards.map((card) => `
    <div class="card">
      <div class="label">${escapeHtml(card.label)}</div>
      <div class="value tnum">${escapeHtml(card.value)}</div>
      ${card.hint ? `<div class="muted">${escapeHtml(card.hint)}</div>` : ''}
    </div>`).join('')
}

function buildPrintPoint(
  route: Route,
  index: number,
  routes: Route[],
  insights: RouteTimingInsightOrNull[],
  currency: string
): string {
  const isStart = route.pointType === 'start'
  const isFinish = route.pointType === 'finish'
  const name = route.destination?.name || `Точка ${index + 1}`
  const kind = isStart ? 'Старт' : isFinish ? 'Финиш' : 'Остановка'
  const insight = insights[index]
  const stay = route.stayDuration || 0
  const times = []

  if (isStart) {
    if (stay > 0) times.push(`Сборы с <b>${escapeHtml(getPreparationTime(route) || '--:--')}</b> (${formatDuration(stay)})`)
    times.push(`Выход <b>${escapeHtml(route.dates?.endTime || '--:--')}</b>`)
  } else if (isFinish) {
    times.push(`Прибытие <b>${escapeHtml(route.dates?.startTime || '--:--')}</b>`)
    if (route.eventTime) times.push(`Событие <b>${escapeHtml(route.eventTime)}</b>`)
  } else {
    times.push(`Прибытие <b>${escapeHtml(route.dates?.startTime || '--:--')}</b>`)
    times.push(`Пребывание <b>${formatDuration(stay)}</b>${insight && insight.maxStayMinutes > stay ? ` (можно до ${formatDuration(insight.maxStayMinutes)})` : ''}`)
    times.push(`Отправление <b>${escapeHtml(route.dates?.endTime || '--:--')}</b>`)
  }

  const badges = []
  if (insight?.hasConflict) badges.push('<span class="badge red">не хватает времени</span>')
  if (route.isLocked || route.fixedField?.length > 0) badges.push('<span class="badge">время закреплено</span>')

  const meta = []
  if (route.destination?.address) meta.push(`Адрес: ${escapeHtml(route.destination.address)}`)
  if (route.notes) meta.push(`Заметка: ${escapeHtml(route.notes)}`)
  if (isFinish && route.preEventBufferMinutes > 0) meta.push(`Желаемый запас перед событием: ${route.preEventBufferMinutes} мин`)
  if (isFinish && route.eventTime) {
    const actualBuffer = getActualArrivalBufferMinutes(route)
    if (actualBuffer !== null) {
      meta.push(actualBuffer < 0
        ? `Опоздание: ${formatDuration(-actualBuffer)}`
        : `Фактический запас: ${formatDuration(actualBuffer)}`)
    }
  }

  const next = routes[index + 1]
  let leg = ''
  if (next) {
    const transport = TRANSPORT_TYPES[route.transportType] || TRANSPORT_TYPES.walking
    const headway = getHeadwayMinutes(route)
    const wait = getWaitMinutes(route)
    const legMeta = [`${formatDuration(getTravelDurationMinutes(route))}`]
    legMeta.push(`${route.dates?.endTime || '--:--'} → ${next.dates?.startTime || '--:--'}`)
    if (headway > 0) legMeta.push(`каждые ${headway} мин`)
    if (wait > 0) legMeta.push(`ждать ${formatDuration(wait)}`)
    if (route.cost > 0) legMeta.push(`${route.cost} ${currency || ''}`.trim())
    leg = `
      <div class="leg">
        <div><span class="transport">${escapeHtml(transport.icon)} ${escapeHtml(transport.name)}</span> · ${escapeHtml(legMeta.join(' · '))}</div>
        ${route.details ? `<div class="muted">${escapeHtml(route.details)}</div>` : ''}
      </div>`
  }

  return `
    <div class="point">
      <div class="point-head">
        <div class="point-name">${index + 1}. ${escapeHtml(name)}</div>
        <div class="point-kind">${escapeHtml(kind)} ${badges.join(' ')}</div>
      </div>
      <div class="times">${times.join('<span class="sep">·</span>')}</div>
      ${meta.length > 0 ? `<div class="muted">${meta.join(' · ')}</div>` : ''}
    </div>
    ${leg}`
}

export function buildTripPrintHtml(trip: Trip): string {
  const routes = trip?.routes || []
  const summary = getTripSummary(trip)
  const insights = getRouteTimingInsights(routes)
  const conflicts = getTimeConflicts(routes)
  const direction = trip?.calcDirection || 'forward'
  const feasibility = getRouteFeasibility(routes, { direction })
  const title = getTripDisplayTitle(trip)
  const isBackward = direction === 'backward'

  const warnings: string[] = []
  if (feasibility.hasConflict) {
    warnings.push(`<div class="warn">Маршрут не помещается: не хватает ${escapeHtml(formatDuration(feasibility.shortfallMinutes))}. Проверьте отмеченную точку.</div>`)
  } else if (conflicts.length > 0) {
    warnings.push(`<div class="warn amber">Конфликтов времени: ${conflicts.length}. Проверьте отмеченные точки.</div>`)
  }
  if (summary.eventTime && summary.actualArrivalBufferMinutes !== null && summary.actualArrivalBufferMinutes < 0) {
    warnings.push(`<div class="warn">Опоздание на событие: ${escapeHtml(formatDuration(-summary.actualArrivalBufferMinutes))}.</div>`)
  }

  const checklist = Array.isArray(trip?.checklist) && trip.checklist.length > 0
    ? `
      <h2>Чек-лист перед выходом</h2>
      <table class="check">
        ${trip.checklist.map((item) => `
          <tr>
            <td style="width: 22px">${item.done ? '✓' : '○'}</td>
            <td class="${item.done ? 'done' : ''}">${escapeHtml(item.label)}</td>
          </tr>`).join('')}
      </table>`
    : ''

  const dateRange = summary.startDate
    ? `${formatPrintDate(summary.startDate)}${summary.endDate && summary.endDate !== summary.startDate ? ` — ${formatPrintDate(summary.endDate)}` : ''}`
    : 'Даты не указаны'

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} — сводка маршрута</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; font-size: 13px; line-height: 1.45; background: #ffffff; }
  .page { max-width: 760px; margin: 0 auto; }
  .tnum { font-variant-numeric: tabular-nums; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .meta { color: #64748b; font-size: 12px; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 18px 0; }
  .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; break-inside: avoid; }
  .card .label { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #64748b; }
  .card .value { font-size: 17px; font-weight: 700; }
  .warn { border: 1px solid #fca5a5; background: #fef2f2; color: #991b1b; border-radius: 8px; padding: 8px 12px; margin-bottom: 10px; font-weight: 600; }
  .warn.amber { border-color: #fcd34d; background: #fffbeb; color: #92400e; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #475569; margin: 22px 0 8px; }
  .point { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; break-inside: avoid; }
  .point-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
  .point-name { font-weight: 700; font-size: 14px; }
  .point-kind { font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: .06em; white-space: nowrap; }
  .times { display: flex; flex-wrap: wrap; gap: 4px 8px; margin-top: 6px; color: #334155; }
  .sep { color: #cbd5e1; }
  .muted { color: #64748b; font-size: 12px; margin-top: 4px; }
  .leg { margin: 0 0 8px 14px; padding: 6px 10px; border-left: 3px solid #94a3b8; background: #f8fafc; border-radius: 0 8px 8px 0; break-inside: avoid; }
  .transport { font-weight: 600; }
  .badge { display: inline-block; padding: 1px 6px; border-radius: 999px; background: #e2e8f0; font-size: 10px; font-weight: 600; color: #334155; text-transform: none; letter-spacing: 0; }
  .badge.red { background: #fee2e2; color: #991b1b; }
  table.check { width: 100%; border-collapse: collapse; }
  table.check td { padding: 4px 6px; border-bottom: 1px solid #f1f5f9; }
  .done { text-decoration: line-through; color: #94a3b8; }
  footer { margin-top: 24px; color: #94a3b8; font-size: 11px; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  @media print {
    body { padding: 0; }
    .page { max-width: none; }
    @page { margin: 14mm; }
  }
</style>
</head>
<body>
  <div class="page">
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">${escapeHtml(dateRange)} · сводка маршрута · ${routes.length} ${routes.length === 1 ? 'точка' : routes.length < 5 ? 'точки' : 'точек'}</div>
    ${warnings.join('')}
    <div class="grid">${buildPrintSummaryCards(summary, trip || {}, isBackward)}</div>
    <h2>Маршрут по точкам</h2>
    ${routes.map((route, index) => buildPrintPoint(route, index, routes, insights, trip?.currency || '₽')).join('')}
    ${checklist}
    <footer>Сформировано в Travel Planner · ${escapeHtml(format(new Date(), 'd MMMM yyyy, HH:mm', { locale: ru }))}</footer>
  </div>
</body>
</html>`
}

export function printTripSummary(trip: Trip): boolean {
  if (typeof window === 'undefined') return false
  const printWindow = window.open('', '_blank', 'width=900,height=1000')
  if (!printWindow) {
    window.print()
    return false
  }
  printWindow.document.open()
  printWindow.document.write(buildTripPrintHtml(trip))
  printWindow.document.close()
  printWindow.focus()
  const triggerPrint = () => printWindow.print()
  if (printWindow.document.readyState === 'complete') {
    window.setTimeout(triggerPrint, 80)
  } else {
    printWindow.addEventListener('load', triggerPrint, { once: true })
  }
  return true
}

export async function copyTripSummary(trip: Trip): Promise<boolean> {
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
