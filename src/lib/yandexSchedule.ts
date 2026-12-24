const KEY_STORAGE = 'travel_yandex_schedule_key'

export function getScheduleApiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) || ''
  } catch {
    return ''
  }
}

export function setScheduleApiKey(key: string): void {
  try {
    localStorage.setItem(KEY_STORAGE, key.trim())
  } catch {
    // ignore
  }
}

export interface ScheduleDeparture {
  departure: string
  arrival: string | null
  threadTitle: string
}

export async function fetchNearestDepartures(from: string, to: string, limit = 3): Promise<ScheduleDeparture[]> {
  const key = getScheduleApiKey()
  if (!key || !from.trim() || !to.trim()) return []
  const url = `https://api.rasp.yandex.net/v3.0/search/?apikey=${encodeURIComponent(key)}&format=json&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&limit=${limit}&transfers=false`
  const response = await fetch(url)
  if (!response.ok) return []
  const data = await response.json()
  const segments: Array<Record<string, unknown>> = data?.segments || []
  return segments.slice(0, limit).map((segment) => {
    const thread = segment?.thread as { title?: string; number?: string } | undefined
    return {
      departure: String(segment?.departure || '').slice(11, 16),
      arrival: segment?.arrival ? String(segment.arrival).slice(11, 16) : null,
      threadTitle: String(thread?.title || thread?.number || 'рейс'),
    }
  }).filter((item) => item.departure)
}
