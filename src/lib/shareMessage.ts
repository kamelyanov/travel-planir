import type { Trip } from '../types'
import { formatDuration, getLiveStatus, getTripSummary } from '../utils/timeUtils'

export function buildShareMessage(trip: Trip, now: Date = new Date()): string {
  const summary = getTripSummary(trip)
  const status = getLiveStatus(trip, now)
  const lines = [
    `Маршрут: ${summary.origin} → ${summary.destination}`,
    `Выход в ${summary.leaveTime || '--:--'}, событие в ${summary.endTime || '--:--'}`,
  ]
  if (summary.actualArrivalBufferMinutes !== null) {
    lines.push(
      summary.actualArrivalBufferMinutes < 0
        ? `Опоздание: ${formatDuration(-summary.actualArrivalBufferMinutes)}`
        : `Запас до события: ${formatDuration(summary.actualArrivalBufferMinutes)}`
    )
  }
  if (status && status.phase !== 'finished') {
    lines.push(`Сейчас: ${status.title} · ${status.detail}`)
  }
  return lines.join('\n')
}

export async function copyShareMessage(trip: Trip, now?: Date): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(buildShareMessage(trip, now))
    return true
  } catch {
    return false
  }
}
