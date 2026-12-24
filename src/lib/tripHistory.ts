const STORAGE_KEY = 'travel_trip_history'

export interface TripHistoryRecord {
  tripId: string
  date: string
  lateMinutes: number
}

export function recordTripCompleted(tripId: string, lateMinutes: number): void {
  try {
    const records = getTripHistory().filter((record) => record.tripId !== tripId)
    records.push({ tripId, date: new Date().toISOString().slice(0, 10), lateMinutes })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(-100)))
  } catch {
    // storage unavailable — streak is a bonus, never block the flow
  }
}

export function getTripHistory(): TripHistoryRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function getOnTimeStreak(): number {
  const records = getTripHistory()
  let streak = 0
  for (let index = records.length - 1; index >= 0; index -= 1) {
    if (records[index].lateMinutes > 0) break
    streak += 1
  }
  return streak
}

const CELEBRATED_KEY = 'travel_celebrated_trips'

export function wasTripCelebrated(tripId: string): boolean {
  try {
    const list: string[] = JSON.parse(localStorage.getItem(CELEBRATED_KEY) || '[]')
    return list.includes(tripId)
  } catch {
    return false
  }
}

export function markTripCelebrated(tripId: string): void {
  try {
    const list: string[] = JSON.parse(localStorage.getItem(CELEBRATED_KEY) || '[]')
    if (!list.includes(tripId)) {
      list.push(tripId)
      localStorage.setItem(CELEBRATED_KEY, JSON.stringify(list.slice(-100)))
    }
  } catch {
    // ignore
  }
}
