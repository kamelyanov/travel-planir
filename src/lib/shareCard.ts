import type { Trip } from '../types'
import { formatDuration, getTripSummary } from '../utils/timeUtils'
import { getTripAchievements } from './tripReadiness'

const CARD_WIDTH = 1080
const CARD_HEIGHT = 1350

export async function buildShareCard(trip: Trip): Promise<string | null> {
  try {
    const summary = getTripSummary(trip)
    const achievements = getTripAchievements(trip).filter((item) => item.earned)
    const canvas = document.createElement('canvas')
    canvas.width = CARD_WIDTH
    canvas.height = CARD_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.fillStyle = '#101216'
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

    ctx.fillStyle = '#5B8CFF'
    ctx.font = '600 34px system-ui, sans-serif'
    ctx.fillText('МОЙ МАРШРУТ', 80, 130)

    ctx.fillStyle = '#F4F5F7'
    ctx.font = '700 72px system-ui, sans-serif'
    const title = (trip.title || 'Поездка').slice(0, 26)
    ctx.fillText(title, 80, 230)

    ctx.fillStyle = '#9AA0AA'
    ctx.font = '400 44px system-ui, sans-serif'
    ctx.fillText(`${summary.origin} → ${summary.destination}`.slice(0, 34), 80, 300)

    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 2
    ctx.strokeRect(80, 380, CARD_WIDTH - 160, 300)

    ctx.fillStyle = '#9AA0AA'
    ctx.font = '500 30px system-ui, sans-serif'
    ctx.fillText('ВЫХОД', 130, 460)
    ctx.fillText('СОБЫТИЕ', CARD_WIDTH - 400, 460)

    ctx.fillStyle = '#F4F5F7'
    ctx.font = '700 110px system-ui, sans-serif'
    ctx.fillText(summary.leaveTime || '--:--', 130, 590)
    ctx.fillText(summary.endTime || '--:--', CARD_WIDTH - 400, 590)

    ctx.fillStyle = '#34D399'
    ctx.font = '500 36px system-ui, sans-serif'
    if (summary.totalMinutes !== null) {
      ctx.fillText(`в пути и на месте: ${formatDuration(summary.totalMinutes)}`, 80, 770)
    }
    if (summary.actualArrivalBufferMinutes !== null) {
      ctx.fillStyle = summary.actualArrivalBufferMinutes < 0 ? '#FB7185' : '#34D399'
      ctx.fillText(
        summary.actualArrivalBufferMinutes < 0
          ? `опоздание: ${formatDuration(-summary.actualArrivalBufferMinutes)}`
          : `запас до события: ${formatDuration(summary.actualArrivalBufferMinutes)}`,
        80, 830
      )
    }

    if (achievements.length > 0) {
      ctx.fillStyle = '#F4F5F7'
      ctx.font = '600 36px system-ui, sans-serif'
      ctx.fillText(`🏅 ${achievements.map((item) => item.label).join(' · ')}`, 80, 960)
    }

    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.font = '400 28px system-ui, sans-serif'
    ctx.fillText('Собрано в Travel Planir', 80, CARD_HEIGHT - 80)

    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

export async function shareTripImage(trip: Trip): Promise<boolean> {
  const dataUrl = await buildShareCard(trip)
  if (!dataUrl) return false

  const blob = await (await fetch(dataUrl)).blob()
  const file = new File([blob], 'marshrut.png', { type: 'image/png' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: trip.title || 'Маршрут' })
      return true
    } catch {
      return false
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'marshrut.png'
  link.click()
  URL.revokeObjectURL(url)
  return true
}
