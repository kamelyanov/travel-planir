import type { Trip } from '../types'
import { getTimeConflicts, getTripSummary } from '../utils/timeUtils'

export interface TripReadiness {
  percent: number
  checklistDone: number
  checklistTotal: number
  conflictsCount: number
  missingTimesCount: number
  eventTimeSet: boolean
}

export function getTripReadiness(trip: Trip): TripReadiness {
  const routes = trip.routes || []
  const checklist = trip.checklist || []
  const checklistDone = checklist.filter((item) => item.done).length
  const checklistTotal = checklist.length
  const conflictsCount = getTimeConflicts(routes).length
  const missingTimesCount = routes.filter(
    (route) => !route.dates?.startTime || !route.dates?.endTime
  ).length
  const finish = routes[routes.length - 1]
  const eventTimeSet = Boolean(finish?.eventTime) || finish?.pointType !== 'finish'

  const parts: Array<{ weight: number; ok: boolean }> = [
    { weight: 30, ok: conflictsCount === 0 },
    { weight: 20, ok: missingTimesCount === 0 },
    { weight: 20, ok: eventTimeSet },
    { weight: 30, ok: checklistTotal === 0 || checklistDone === checklistTotal },
  ]
  const percent = Math.round(
    parts.reduce((sum, part) => sum + (part.ok ? part.weight : 0), 0)
  )

  return { percent, checklistDone, checklistTotal, conflictsCount, missingTimesCount, eventTimeSet }
}

export interface TripAchievement {
  id: string
  label: string
  earned: boolean
}

export function getTripAchievements(trip: Trip): TripAchievement[] {
  const routes = trip.routes || []
  const summary = getTripSummary(trip)
  const readiness = getTripReadiness(trip)
  const hasManualEdits = routes.some((route) => (route.fixedField?.length || 0) > 0 || route.isLocked)

  return [
    {
      id: 'on-time',
      label: 'Без опозданий',
      earned: summary.actualArrivalBufferMinutes === null || summary.actualArrivalBufferMinutes >= 0,
    },
    {
      id: 'backup-plan',
      label: 'Запасной план',
      earned: (trip.alternatives?.length || 0) > 0,
    },
    {
      id: 'precise',
      label: 'Точный расчёт',
      earned: readiness.conflictsCount === 0 && readiness.missingTimesCount === 0 && hasManualEdits,
    },
    {
      id: 'packed',
      label: 'Сборы готовы',
      earned: readiness.checklistTotal > 0 && readiness.checklistDone === readiness.checklistTotal,
    },
  ]
}
